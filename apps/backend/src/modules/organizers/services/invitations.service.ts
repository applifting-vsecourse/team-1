import { Locale } from "@/core/email/locale"
import { UnitOfWork } from "@/core/prisma/unit-of-work"
import {
  canInviteAccount,
  isInvitationPending,
  returningMembership,
} from "@/modules/organizers/domain/invitation"
import {
  InvitationByToken,
  OrganizersRepository,
} from "@/modules/organizers/repositories/organizers.repository"
import { hashInvitationToken } from "@/modules/organizers/services/organizers.service"
import type { BetterAuth } from "@/shared/auth/providers/better-auth.provider"
import { AppException } from "@/shared/errors/app.exception"
import { HttpStatus, Inject, Injectable } from "@nestjs/common"

const invalid = (): AppException => new AppException(HttpStatus.GONE, "INVITATION_INVALID")

/** New accounts prove ownership with the token. Returning organizers also need a matching session. */
@Injectable()
export class InvitationsService {
  constructor(
    private readonly repository: OrganizersRepository,
    private readonly unitOfWork: UnitOfWork,
    @Inject("BetterAuth") private readonly auth: BetterAuth,
  ) {}

  async find(token: string): Promise<InvitationByToken & { existingAccount: boolean }> {
    const invitation = await this.repository.findByTokenHash(hashInvitationToken(token))
    if (!invitation || !isInvitationPending(invitation, new Date())) throw invalid()
    const account = await this.repository.invitationAccount(invitation.email)
    if (!canInviteAccount(account)) throw invalid()
    return { ...invitation, existingAccount: account !== null }
  }

  async join(token: string, userId: string): Promise<void> {
    const invitation = await this.find(token)
    if (!invitation.existingAccount) throw invalid()
    await this.unitOfWork.run(async (tx) => {
      if (!(await this.repository.claimInvitation(tx, invitation.id))) throw invalid()
      await this.repository.lockAccount(tx, userId)
      const account = await this.repository.invitationAccount(invitation.email, tx)
      const membership = returningMembership(account, userId, invitation.organizationId)
      if (!membership) throw invalid()
      await this.repository.restoreMembership(tx, membership)
    })
  }

  async accept(
    input: { token: string; name: string; password: string },
    locale: Locale,
  ): Promise<void> {
    const invitation = await this.find(input.token)
    if (invitation.existingAccount) throw invalid()
    const context = await this.auth.$context
    const passwordHash = await context.password.hash(input.password)
    try {
      await this.unitOfWork.run(async (tx) => {
        if (!(await this.repository.claimInvitation(tx, invitation.id))) throw invalid()
        await this.repository.createOrganizer(tx, {
          email: invitation.email,
          name: input.name.trim(),
          passwordHash,
          locale,
          organizationId: invitation.organizationId,
          // The link from the invitation e-mail is the e-mail verification (D-109).
          isEmailVerified: true,
        })
      })
    } catch (error) {
      // The e-mail got an account after the invitation was sent.
      if (this.repository.isDuplicateEmail(error)) throw invalid()
      throw error
    }
  }
}
