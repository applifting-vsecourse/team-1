import { createHash } from "node:crypto"
import { Transaction, UnitOfWork } from "@/core/prisma/unit-of-work"
import {
  canRemoveMember,
  invitationRefusal,
  isInvitationPending,
} from "@/modules/organizers/domain/invitation"
import {
  Invitation,
  Member,
  OrganizersRepository,
} from "@/modules/organizers/repositories/organizers.repository"
import { InvitationDelivery } from "@/modules/organizers/services/invitation-delivery"
import { Identity } from "@/shared/auth/domain/identity"
import { AppException } from "@/shared/errors/app.exception"
import { OrganizationAccessService } from "@/shared/organization-access/organization-access.service"
import { generateToken } from "@/shared/utils/token"
import { ForbiddenException, HttpStatus, Injectable } from "@nestjs/common"

export const hashInvitationToken = (token: string): string =>
  createHash("sha256").update(token).digest("hex")

@Injectable()
export class OrganizersService {
  constructor(
    private readonly repository: OrganizersRepository,
    private readonly access: OrganizationAccessService,
    private readonly unitOfWork: UnitOfWork,
    private readonly delivery: InvitationDelivery,
  ) {}

  async list(
    user: Identity,
    organizationId: string,
  ): Promise<{ members: Member[]; invitations: Invitation[] }> {
    await this.access.assertCanAccessOrganization(user, organizationId)
    const [members, invitations] = await Promise.all([
      this.repository.findMembers(organizationId),
      this.repository.findOpenInvitations(organizationId),
    ])
    const now = new Date()
    return { members, invitations: invitations.filter((item) => isInvitationPending(item, now)) }
  }

  async invite(user: Identity, organizationId: string, input: string): Promise<Invitation> {
    await this.access.assertCanAccessOrganization(user, organizationId)
    const email = input.trim().toLowerCase()
    const token = generateToken(32)
    const invitation = await this.unitOfWork.run(async (tx) => {
      await this.lockAsMember(tx, user, organizationId)
      const refusal = invitationRefusal({
        isRegistered: await this.repository.isEmailRegistered(tx, email),
        invitations: await this.repository.findInvitationsOfEmail(tx, organizationId, email),
        now: new Date(),
      })
      if (refusal) throw new AppException(HttpStatus.CONFLICT, refusal)
      return this.repository.createInvitation(tx, {
        organizationId,
        email,
        tokenHash: hashInvitationToken(token),
        invitedById: user.id,
      })
    })
    await this.delivery.send(email, token)
    return invitation
  }

  async cancel(user: Identity, organizationId: string, invitationId: string): Promise<void> {
    await this.access.assertCanAccessOrganization(user, organizationId)
    await this.repository.cancelInvitation(organizationId, invitationId)
  }

  async remove(user: Identity, organizationId: string, memberId: string): Promise<void> {
    await this.access.assertCanAccessOrganization(user, organizationId)
    if (!canRemoveMember(user.id, memberId)) {
      throw new AppException(HttpStatus.CONFLICT, "CANNOT_REMOVE_YOURSELF")
    }
    await this.unitOfWork.run(async (tx) => {
      await this.lockAsMember(tx, user, organizationId)
      await this.repository.removeMember(tx, organizationId, memberId)
    })
  }

  /**
   * Re-checks the membership under the lock: two organizers removing each other at once must not
   * leave the organization empty.
   */
  private async lockAsMember(
    tx: Transaction,
    user: Identity,
    organizationId: string,
  ): Promise<void> {
    await this.repository.lockOrganization(tx, organizationId)
    if (!(await this.repository.isMember(tx, organizationId, user.id))) {
      throw new ForbiddenException()
    }
  }
}
