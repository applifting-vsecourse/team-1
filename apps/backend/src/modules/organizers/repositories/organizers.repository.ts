import { randomUUID } from "node:crypto"
import { Locale } from "@/core/email/locale"
import { PrismaService } from "@/core/prisma/prisma.service"
import { prismaTransaction, Transaction } from "@/core/prisma/unit-of-work"
import { Prisma } from "@/generated/prisma/client"
import {
  InvitationAccount,
  InvitationTimes,
  RestoredMembership,
} from "@/modules/organizers/domain/invitation"
import { Injectable } from "@nestjs/common"

export type Member = { userId: string; name: string; email: string }
export type Invitation = InvitationTimes & { id: string; email: string }
export type InvitationByToken = Invitation & {
  organizationId: string
  organizationName: string
  inviterName: string | null
}
export type NewOrganizer = {
  email: string
  name: string
  passwordHash: string
  locale: Locale
  organizationId: string
  isEmailVerified: boolean
}

const invitationFields = {
  id: true,
  email: true,
  acceptedAt: true,
  cancelledAt: true,
  expiresAt: true,
} as const

@Injectable()
export class OrganizersRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findMembers(organizationId: string): Promise<Member[]> {
    const members = await this.prisma.organizationMember.findMany({
      where: { organizationId },
      select: { user: { select: { id: true, name: true, email: true } } },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    })
    return members.map(({ user }) => ({ userId: user.id, name: user.name, email: user.email }))
  }

  async findOpenInvitations(organizationId: string): Promise<Invitation[]> {
    return this.prisma.organizationInvitation.findMany({
      where: { organizationId, acceptedAt: null, cancelledAt: null },
      select: invitationFields,
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    })
  }

  /** Serializes invitations and removals of one organization until the transaction ends. */
  async lockOrganization(tx: Transaction, organizationId: string): Promise<void> {
    await prismaTransaction(tx)
      .$queryRaw`SELECT id FROM organization WHERE id = ${organizationId} FOR UPDATE`
  }

  async invitationAccount(email: string, tx?: Transaction): Promise<InvitationAccount | null> {
    const client = tx ? prismaTransaction(tx) : this.prisma
    const account = await client.user.findUnique({
      where: { email },
      select: {
        id: true,
        accountType: true,
        memberships: { select: { organizationId: true }, take: 1 },
      },
    })
    if (!account) return null
    return {
      id: account.id,
      accountType: account.accountType,
      hasMembership: account.memberships.length > 0,
    }
  }

  async lockAccount(tx: Transaction, id: string): Promise<void> {
    // Serialize competing invitations and organization creation before re-reading membership.
    await prismaTransaction(tx).$queryRaw`SELECT id FROM "user" WHERE id = ${id} FOR UPDATE`
  }

  async restoreMembership(tx: Transaction, membership: RestoredMembership): Promise<void> {
    await prismaTransaction(tx).user.update({
      where: { id: membership.userId },
      data: {
        accessRemovedAt: membership.accessRemovedAt,
        emailVerified: membership.isEmailVerified,
        memberships: { create: { organizationId: membership.organizationId } },
      },
    })
  }

  async findOrganizationName(organizationId: string): Promise<string> {
    const { name } = await this.prisma.organization.findUniqueOrThrow({
      where: { id: organizationId },
      select: { name: true },
    })
    return name
  }

  async findInvitationsOfEmail(
    tx: Transaction,
    organizationId: string,
    email: string,
  ): Promise<Invitation[]> {
    return prismaTransaction(tx).organizationInvitation.findMany({
      where: { organizationId, email },
      select: invitationFields,
    })
  }

  async createInvitation(
    tx: Transaction,
    data: { organizationId: string; email: string; tokenHash: string; invitedById: string },
  ): Promise<Invitation> {
    return prismaTransaction(tx).organizationInvitation.create({ data, select: invitationFields })
  }

  /** False when the organization has no such pending invitation. */
  async cancelInvitation(organizationId: string, id: string, tx?: Transaction): Promise<boolean> {
    const client = tx ? prismaTransaction(tx) : this.prisma
    const { count } = await client.organizationInvitation.updateMany({
      where: { id, organizationId, acceptedAt: null, cancelledAt: null },
      data: { cancelledAt: new Date() },
    })
    return count > 0
  }

  async isMember(tx: Transaction, organizationId: string, userId: string): Promise<boolean> {
    const count = await prismaTransaction(tx).organizationMember.count({
      where: { organizationId, userId },
    })
    return count > 0
  }

  /**
   * Ends the membership; false when there was none. The account stays, so the history keeps its
   * name; what the bell and the start page would still show of the organization goes with the
   * membership.
   */
  async removeMember(tx: Transaction, organizationId: string, userId: string): Promise<boolean> {
    const client = prismaTransaction(tx)
    const { count } = await client.organizationMember.deleteMany({
      where: { organizationId, userId },
    })
    if (count === 0) return false
    await client.user.update({ where: { id: userId }, data: { accessRemovedAt: new Date() } })
    await client.notification.deleteMany({
      where: {
        userId,
        OR: [
          { application: { organizationId } },
          { eventPost: { organizationId } },
          { deliveryEvent: { organizationId } },
        ],
      },
    })
    await client.lastOpenedEvent.deleteMany({ where: { userId, event: { organizationId } } })
    return true
  }

  async findByTokenHash(tokenHash: string): Promise<InvitationByToken | null> {
    const found = await this.prisma.organizationInvitation.findUnique({
      where: { tokenHash },
      select: {
        ...invitationFields,
        organizationId: true,
        organization: { select: { name: true } },
        invitedBy: { select: { name: true } },
      },
    })
    if (!found) return null
    const { organization, invitedBy, ...invitation } = found
    return {
      ...invitation,
      organizationName: organization.name,
      inviterName: invitedBy?.name ?? null,
    }
  }

  /**
   * Marks the invitation used. False when it was used or cancelled meanwhile: of two concurrent
   * accepts only one gets the row.
   */
  async claimInvitation(tx: Transaction, id: string): Promise<boolean> {
    const { count } = await prismaTransaction(tx).organizationInvitation.updateMany({
      where: { id, acceptedAt: null, cancelledAt: null },
      data: { acceptedAt: new Date() },
    })
    return count === 1
  }

  /**
   * The account, its password and the membership, written the way BetterAuth's sign-up writes them
   * but inside our transaction, which BetterAuth's own adapter can't join.
   */
  async createOrganizer(tx: Transaction, organizer: NewOrganizer): Promise<string> {
    const id = randomUUID()
    const now = new Date()
    await prismaTransaction(tx).user.create({
      data: {
        id,
        email: organizer.email,
        name: organizer.name,
        emailVerified: organizer.isEmailVerified,
        accountType: "ORGANIZER",
        locale: organizer.locale,
        createdAt: now,
        updatedAt: now,
        accounts: {
          create: {
            id: randomUUID(),
            providerId: "credential",
            accountId: id,
            password: organizer.passwordHash,
            createdAt: now,
            updatedAt: now,
          },
        },
        memberships: { create: { organizationId: organizer.organizationId } },
      },
    })
    return id
  }

  isDuplicateEmail(error: unknown): boolean {
    return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002"
  }
}
