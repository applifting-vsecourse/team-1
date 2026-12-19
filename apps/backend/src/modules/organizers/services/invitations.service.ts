import { Locale } from "@/core/email/locale"
import { UnitOfWork } from "@/core/prisma/unit-of-work"
import { isInvitationPending } from "@/modules/organizers/domain/invitation"
import {
  InvitationByToken,
  OrganizersRepository,
} from "@/modules/organizers/repositories/organizers.repository"
import { hashInvitationToken } from "@/modules/organizers/services/organizers.service"
import type { BetterAuth } from "@/shared/auth/providers/better-auth.provider"
import { AppException } from "@/shared/errors/app.exception"
import { HttpStatus, Inject, Injectable } from "@nestjs/common"

const invalid = (): AppException => new AppException(HttpStatus.GONE, "INVITATION_INVALID")

/** The public side of an invitation: whoever holds the token from the link, without an account. */
@Injectable()
export class InvitationsService {
  constructor(
    private readonly repository: OrganizersRepository,
    private readonly unitOfWork: UnitOfWork,
    @Inject("BetterAuth") private readonly auth: BetterAuth,
  ) {}

  /**
   * The invitation behind a link that can still be accepted; 410 otherwise. That includes an
   * e-mail that got an account after the invitation was sent: it reads like a cancelled one.
   */
  async find(token: string): Promise<InvitationByToken> {
    const invitation = await this.repository.findByTokenHash(hashInvitationToken(token))
    if (!invitation || !isInvitationPending(invitation, new Date())) throw invalid()
    if (await this.repository.isEmailRegistered(invitation.email)) throw invalid()
    return invitation
  }

  async accept(
    input: { token: string; name: string; password: string },
    locale: Locale,
  ): Promise<void> {
    const invitation = await this.find(input.token)
    const context = await this.auth.$context
    const passwordHash = await context.password.hash(input.password)
    try {
      await this.unitOfWork.run(async (tx) => {
        if (!(await this.repository.claimInvitation(tx, invitation.id))) throw invalid()
        const userId = await this.repository.createOrganizer(tx, {
          email: invitation.email,
          name: input.name.trim(),
          passwordHash,
          locale,
          organizationId: invitation.organizationId,
          // The link from the invitation e-mail is the e-mail verification (D-109).
          isEmailVerified: true,
        })
        await this.repository.setAcceptedBy(tx, invitation.id, userId)
      })
    } catch (error) {
      // The e-mail got an account after the invitation was sent.
      if (this.repository.isDuplicateEmail(error)) throw invalid()
      throw error
    }
  }
}
