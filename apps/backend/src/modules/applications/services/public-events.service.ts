import { isOpenForApplications, PublicEvent } from "@/modules/applications/domain/public-event"
import { hasPublicRegistrationLink } from "@/modules/applications/domain/registration-launch"
import { termAcceptsSelection } from "@/modules/applications/domain/term-selection-window"
import { todayInPrague } from "@/modules/applications/domain/waitlist-expiry"
import { PublicEventsRepository } from "@/modules/applications/repositories/public-events.repository"
import { AppException } from "@/shared/errors/app.exception"
import { HttpStatus, Injectable } from "@nestjs/common"
import { RegistrationLaunchService } from "./registration-launch.service"

@Injectable()
export class PublicEventsService {
  constructor(
    private readonly repository: PublicEventsRepository,
    private readonly registration: RegistrationLaunchService,
  ) {}

  /** The event behind an application link; an unknown or unpublished link is a 404. */
  async getByPublicToken(publicToken: string): Promise<PublicEvent> {
    await this.registration.launchDue({ publicToken })
    const found = await this.repository.findByPublicToken(publicToken)
    if (
      !found ||
      !hasPublicRegistrationLink(found.event) ||
      !isOpenForApplications({
        termCount: found.event.terms.length,
        termsWithoutRooms: found.termsWithoutRooms,
        evaluationModePending: found.evaluationModePending,
      })
    ) {
      throw new AppException(HttpStatus.NOT_FOUND, "NOT_FOUND")
    }
    const today = todayInPrague(new Date())
    const terms = found.event.terms.filter((term) =>
      termAcceptsSelection(
        { startsOn: new Date(term.startsOn), endsOn: new Date(term.endsOn) },
        today,
        false,
      ),
    )
    if (!terms.length) throw new AppException(HttpStatus.NOT_FOUND, "NOT_FOUND")
    return { ...found.event, terms }
  }
}
