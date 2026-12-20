import { randomUUID } from "node:crypto"
import { Transaction } from "@/core/prisma/unit-of-work"
import {
  mergeRequirementsChanges,
  RequirementsChanges,
  warningRecipients,
} from "@/modules/notifications/domain/locked-requirements-warning"
import {
  ApplicationRequirementsScope,
  LockedRequirementsNotificationsRepository,
} from "@/modules/notifications/repositories/locked-requirements-notifications.repository"
import { Injectable } from "@nestjs/common"

@Injectable()
export class LockedRequirementsNotificationsService {
  constructor(private readonly repository: LockedRequirementsNotificationsRepository) {}

  /** Call inside the requirement write, under the event lock shared with assignment changes. */
  async recordChange(
    tx: Transaction,
    scope: ApplicationRequirementsScope,
    changes: RequirementsChanges,
  ): Promise<void> {
    const assignments = await this.repository.findLockedAssignments(tx, scope)
    if (!assignments.length) return
    const members = await this.repository.findMembers(tx, scope.organizationId)
    const organizerIds = warningRecipients(members)
    if (!organizerIds.length) return
    for (const assignment of assignments) {
      const pending = await this.repository.findPendingChanges(tx, scope, assignment)
      await this.repository.saveWarning(
        tx,
        scope,
        {
          ...assignment,
          ...mergeRequirementsChanges(changes, pending),
          warningId: randomUUID(),
        },
        organizerIds,
      )
    }
  }
}
