import { EmailService } from "@/core/email/interfaces/email-service.interface"
import type { Locale } from "@/core/email/locale"
import { renderEmail } from "@/core/email/render"
import { OrganizerInvite, organizerInviteSubject } from "@/core/email/templates/organizer-invite"
import { Config } from "@/shared/config/config.service"
import { Inject, Injectable } from "@nestjs/common"

/** The one place an invitation leaves the app: the e-mail with the link to accept it. */
@Injectable()
export class InvitationDelivery {
  constructor(
    private readonly config: Config,
    @Inject("EmailService") private readonly email: EmailService,
  ) {}

  /** Throws when the e-mail was not handed over. */
  async send(invitation: {
    email: string
    token: string
    inviterName: string
    organizationName: string
    locale: Locale
  }): Promise<void> {
    const { email, token, inviterName, organizationName, locale } = invitation
    const html = await renderEmail(OrganizerInvite, {
      inviterName,
      organizationName,
      url: `${this.config.frontendUrl}/organizer/invitation?token=${encodeURIComponent(token)}`,
      locale,
    })
    await this.email.sendEmail(email, organizerInviteSubject(locale, organizationName), html)
  }
}
