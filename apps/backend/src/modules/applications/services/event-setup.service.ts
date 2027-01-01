import { Transaction } from "@/core/prisma/unit-of-work"
import { isOpenForApplications } from "@/modules/applications/domain/public-event"
import { LaunchChoice } from "@/modules/applications/domain/registration-launch"
import { EventSetupRepository } from "@/modules/applications/repositories/event-setup.repository"
import { Injectable } from "@nestjs/common"
import { RegistrationLaunchService } from "./registration-launch.service"

@Injectable()
export class EventSetupService {
  constructor(
    private readonly repository: EventSetupRepository,
    private readonly registration: RegistrationLaunchService,
  ) {}

  async launchDueRegistration(transaction: Transaction, eventId: string): Promise<void> {
    await this.registration.launchDueUnderLock(transaction, eventId)
  }

  async rescheduleForNewStarts(
    transaction: Transaction,
    eventId: string,
    startsOn: string[],
    choice?: LaunchChoice,
  ): Promise<void> {
    await this.registration.rescheduleForNewStarts(transaction, eventId, startsOn, choice)
  }

  /** Remember a complete setup before a write can undo it. The caller holds the event lock. */
  async preserveCompletedSetup(
    transaction: Transaction,
    eventId: string,
    organizationId: string,
  ): Promise<void> {
    await this.launchDueRegistration(transaction, eventId)
    const setup = await this.repository.findUnrecordedSetup(transaction, eventId, organizationId)
    if (setup && isOpenForApplications(setup)) {
      await this.repository.markCompleted(transaction, eventId, organizationId)
    }
  }
}
