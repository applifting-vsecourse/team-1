import { Transaction } from "@/core/prisma/unit-of-work"
import { isOpenForApplications } from "@/modules/applications/domain/public-event"
import { EventSetupRepository } from "@/modules/applications/repositories/event-setup.repository"
import { Injectable } from "@nestjs/common"

@Injectable()
export class EventSetupService {
  constructor(private readonly repository: EventSetupRepository) {}

  /** Remember a complete setup before a write can undo it. The caller holds the event lock. */
  async preserveCompletedSetup(
    transaction: Transaction,
    eventId: string,
    organizationId: string,
  ): Promise<void> {
    const setup = await this.repository.findUnrecordedSetup(transaction, eventId, organizationId)
    if (setup && isOpenForApplications(setup)) {
      await this.repository.markCompleted(transaction, eventId, organizationId)
    }
  }
}
