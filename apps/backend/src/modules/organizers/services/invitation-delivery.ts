import { Config } from "@/shared/config/config.service"
import { Injectable, Logger } from "@nestjs/common"

/**
 * The one place an invitation leaves the app. Its e-mail is not in the catalogue yet
 * (docs/emaily/KATALOG.md), so nothing is sent: the template and the sending belong here once the
 * PM approves it.
 */
@Injectable()
export class InvitationDelivery {
  private readonly logger = new Logger(InvitationDelivery.name)

  constructor(private readonly config: Config) {}

  send(email: string, token: string): Promise<void> {
    const { frontendUrl, resendApiKey, smtpHost } = this.config
    // The link is a credential: print it only where mail goes to the console anyway.
    if (!resendApiKey && !smtpHost) {
      this.logger.log(`Invitation for ${email}: ${frontendUrl}/organizer/invitation?token=${token}`)
    }
    return Promise.resolve()
  }
}
