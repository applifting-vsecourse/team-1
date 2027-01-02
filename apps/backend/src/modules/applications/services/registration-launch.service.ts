import { Transaction, UnitOfWork } from "@/core/prisma/unit-of-work"
import {
  canLaunchRegistration,
  decideLaunchForNewStarts,
  decideRegistrationLaunch,
  LaunchChoice,
  RegistrationLaunchCommand,
  RegistrationLaunchRejection,
  scheduleChanged,
} from "@/modules/applications/domain/registration-launch"
import {
  RegistrationLaunchRepository,
  ScheduledRegistrationScope,
} from "@/modules/applications/repositories/registration-launch.repository"
import { AppException } from "@/shared/errors/app.exception"
import { HttpStatus, Injectable, Logger } from "@nestjs/common"

const rejectionStatus: Record<RegistrationLaunchRejection, HttpStatus> = {
  REGISTRATION_ALREADY_LAUNCHED: HttpStatus.CONFLICT,
  REGISTRATION_NOT_READY: HttpStatus.CONFLICT,
  REGISTRATION_INVALID_TIME: HttpStatus.BAD_REQUEST,
  REGISTRATION_TIME_IN_PAST: HttpStatus.BAD_REQUEST,
  REGISTRATION_AFTER_TERM_START: HttpStatus.BAD_REQUEST,
  REGISTRATION_SCHEDULE_CHANGED: HttpStatus.CONFLICT,
}

@Injectable()
export class RegistrationLaunchService {
  private readonly logger = new Logger(RegistrationLaunchService.name)

  constructor(
    private readonly repository: RegistrationLaunchRepository,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  async change(eventId: string, command: RegistrationLaunchCommand): Promise<void> {
    const rejection = await this.unitOfWork.forEvent(eventId, async (tx) => {
      const state = await this.repository.findState(tx, eventId)
      if (!state) return "NOT_FOUND"
      const now = new Date()
      const decision = decideRegistrationLaunch(state, command, now)
      if (decision.kind === "schedule") {
        await this.repository.setSchedule(
          tx,
          eventId,
          decision.scheduledAt,
          scheduleChanged(state, decision.scheduledAt),
        )
        return
      }
      if (decision.kind === "launch") await this.repository.launch(tx, eventId, now)
      return decision.rejection
    })
    // An overdue schedule can launch while rejecting the proposed change; commit that first.
    if (!rejection) return
    const status = rejection === "NOT_FOUND" ? HttpStatus.NOT_FOUND : rejectionStatus[rejection]
    throw new AppException(status, rejection)
  }

  /** Runs before the terms are written; a rejection rolls the whole write back. */
  async rescheduleForNewStarts(
    tx: Transaction,
    eventId: string,
    startsOn: string[],
    choice: LaunchChoice = {},
  ): Promise<void> {
    const state = await this.repository.findState(tx, eventId)
    if (!state) return
    const days = startsOn.map((day) => new Date(day))
    const decision = decideLaunchForNewStarts(state, days, choice, new Date())
    if (!decision) return
    if (decision.kind === "reject") {
      throw new AppException(rejectionStatus[decision.rejection], decision.rejection)
    }
    await this.repository.setSchedule(
      tx,
      eventId,
      decision.scheduledAt,
      scheduleChanged(state, decision.scheduledAt),
    )
  }

  async launchDue(scope: ScheduledRegistrationScope = {}): Promise<void> {
    const now = new Date()
    const due = await this.repository.findDueStates(now, scope)
    for (const { id, state } of due) {
      if (!canLaunchRegistration(state, now)) continue
      // The snapshot avoids locking unready events, while the locked read protects the write.
      try {
        await this.unitOfWork.forEvent(id, (tx) => this.launchDueUnderLock(tx, id))
      } catch (error) {
        this.logger.error(`Scheduled registration launch failed for event ${id}`, error)
      }
    }
  }

  async launchDueUnderLock(tx: Transaction, eventId: string): Promise<void> {
    const now = new Date()
    const state = await this.repository.findState(tx, eventId, now)
    if (state && canLaunchRegistration(state, now)) {
      await this.repository.launch(tx, eventId, now)
    }
  }
}
