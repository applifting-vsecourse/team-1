import { createHash } from "node:crypto"
import { EmailDeliveryError } from "@/core/email/interfaces/email-delivery.error"
import type { Locale } from "@/core/email/locale"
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
import { HttpStatus, Injectable, Logger } from "@nestjs/common"

export const hashInvitationToken = (token: string): string =>
  createHash("sha256").update(token).digest("hex")

@Injectable()
export class OrganizersService {
  private readonly logger = new Logger(OrganizersService.name)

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

  async invite(
    user: Identity,
    organizationId: string,
    input: string,
    locale: Locale,
  ): Promise<Invitation> {
    await this.access.assertCanAccessOrganization(user, organizationId)
    const email = input.trim().toLowerCase()
    const token = generateToken(32)
    const invitation = await this.unitOfWork.run(async (tx) => {
      await this.lockAsMember(tx, user, organizationId)
      const refusal = invitationRefusal({
        isRegistered: await this.repository.isEmailRegistered(email, tx),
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
    try {
      await this.delivery.send({
        email,
        token,
        inviterName: user.name ?? user.email,
        organizationName: await this.repository.findOrganizationName(organizationId),
        locale,
      })
    } catch (error) {
      // The provider may have taken the message: the link then works and must stay valid.
      if (error instanceof EmailDeliveryError && error.outcome === "UNKNOWN") {
        this.logger.warn(`Invitation e-mail ${invitation.id} may have been sent: ${error.message}`)
        return invitation
      }
      // Nobody has the link, so a pending invitation would only block inviting the e-mail again.
      await this.repository.cancelInvitation(organizationId, invitation.id)
      this.logger.error(`Invitation e-mail ${invitation.id} was not sent: ${String(error)}`)
      throw new AppException(HttpStatus.BAD_GATEWAY, "INVITATION_DELIVERY_FAILED")
    }
    return invitation
  }

  async cancel(user: Identity, organizationId: string, invitationId: string): Promise<void> {
    await this.access.assertCanAccessOrganization(user, organizationId)
    await this.unitOfWork.run(async (tx) => {
      await this.lockAsMember(tx, user, organizationId)
      // Not an invitation of this organization (or not pending): not ours to cancel.
      if (!(await this.repository.cancelInvitation(organizationId, invitationId, tx))) {
        throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
      }
    })
  }

  async remove(user: Identity, organizationId: string, memberId: string): Promise<void> {
    await this.access.assertCanAccessOrganization(user, organizationId)
    if (!canRemoveMember(user.id, memberId)) {
      throw new AppException(HttpStatus.CONFLICT, "CANNOT_REMOVE_YOURSELF")
    }
    await this.unitOfWork.run(async (tx) => {
      await this.lockAsMember(tx, user, organizationId)
      // Not a member of this organization (or not at all): nothing to remove, and it is not ours.
      if (!(await this.repository.removeMember(tx, organizationId, memberId))) {
        throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
      }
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
      throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
    }
  }
}
