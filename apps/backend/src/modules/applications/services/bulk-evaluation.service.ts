import { inReceiptOrder } from "@/modules/applications/domain/bulk-confirmation"
import { DECISION_TARGET } from "@/modules/applications/domain/bulk-decision"
import {
  BulkEvaluationPlan,
  BulkEvaluationRestChoice,
  planBulkEvaluation,
} from "@/modules/applications/domain/bulk-evaluation"
import {
  computeAvailablePlaces,
  countByGender,
  hasSharedRooms,
} from "@/modules/applications/domain/capacity"
import {
  BulkConfirmationRepository,
  BulkTermState,
} from "@/modules/applications/repositories/bulk-confirmation.repository"
import { TermStatusService } from "@/modules/applications/services/term-status.service"
import { Identity } from "@/shared/auth/domain/identity"
import { GenderCounts } from "@/shared/domain/gender"
import { AppException } from "@/shared/errors/app.exception"
import { OrganizationAccessService } from "@/shared/organization-access/organization-access.service"
import { HttpException, HttpStatus, Injectable } from "@nestjs/common"

export type GenderBreakdown = { total: number; byGender: GenderCounts }

export type BulkEvaluationPreview = {
  /** Selected applications that are still waiting for evaluation in the term. */
  selected: GenderBreakdown
  confirm: EvaluationGroup
  /** Do not fit: the organizer chooses what happens to them. */
  rest: EvaluationGroup
  freePlaces: GenderCounts
  /** Shared rooms: both genders draw from one pool, so the two numbers are the same. */
  isShared: boolean
}

type EvaluationGroup = GenderBreakdown & {
  applications: { applicationId: string; name: string }[]
}

const sameOrder = (current: string[], expected: string[]) =>
  current.length === expected.length && current.every((id, index) => id === expected[index])

export type BulkEvaluationResult = {
  confirmed: string[]
  waitlisted: string[]
  rejected: string[]
  unchanged: string[]
}

const breakdown = (candidates: { gender: "FEMALE" | "MALE" }[]): GenderBreakdown => ({
  total: candidates.length,
  byGender: countByGender(candidates),
})

/**
 * Previews and evaluates the selected applications of one term (#872) in order of receipt. Capacity, the transition rules, the log and the e-mails are not repeated here: every
 * change is the single change of `TermStatusService`, as for an individual decision (US-28).
 */
@Injectable()
export class BulkEvaluationService {
  constructor(
    private readonly repository: BulkConfirmationRepository,
    private readonly access: OrganizationAccessService,
    private readonly statuses: TermStatusService,
  ) {}

  async preview(
    user: Identity,
    eventId: string,
    termId: string,
    applicationIds: string[],
  ): Promise<BulkEvaluationPreview> {
    const { state } = await this.load(user, eventId, termId, applicationIds)
    return this.describe(state)
  }

  async evaluate(
    user: Identity,
    eventId: string,
    termId: string,
    applicationIds: string[],
    expectedPlan: BulkEvaluationPlan,
    rest?: BulkEvaluationRestChoice,
  ): Promise<BulkEvaluationResult> {
    const { organizationId, state } = await this.load(user, eventId, termId, applicationIds)
    const plan = planBulkEvaluation(state.rooms, state.confirmedGenders, state.candidates)
    if (!sameOrder(plan.confirm, expectedPlan.confirm) || !sameOrder(plan.rest, expectedPlan.rest))
      throw new AppException(HttpStatus.CONFLICT, "EVALUATION_PLAN_CHANGED")
    // Whoever does not fit must be decided on knowingly: no choice, no evaluation.
    if (plan.rest.length > 0 && !rest)
      throw new AppException(HttpStatus.BAD_REQUEST, "EVALUATION_REST_REQUIRED")
    const toConfirm = new Set(plan.confirm)
    const restTarget = rest && rest !== "KEEP" ? DECISION_TARGET[rest] : undefined
    const result: BulkEvaluationResult = {
      confirmed: [],
      waitlisted: [],
      rejected: [],
      unchanged: [],
    }
    const waiting = new Set(state.candidates.map((row) => row.applicationId))
    result.unchanged.push(...[...new Set(applicationIds)].filter((id) => !waiting.has(id)))
    for (const candidate of inReceiptOrder(state.candidates)) {
      const id = candidate.applicationId
      const to = toConfirm.has(id) ? "CONFIRMED" : restTarget
      if (!to) {
        result.unchanged.push(id)
        continue
      }
      try {
        await this.statuses.applyChange({
          organizationId,
          applicationId: id,
          termId,
          to,
          actorId: user.id,
          isOverCapacityConfirmed: false,
          isEmailQueued: true,
          // Somebody may have decided the application meanwhile: that decision stays.
          expectedFrom: "TO_EVALUATE",
        })
        if (to === "CONFIRMED") result.confirmed.push(id)
        else if (to === "CANCELLED") result.rejected.push(id)
        else result.waitlisted.push(id)
      } catch (error) {
        // A concurrent decision or loss of capacity leaves this application unchanged.
        if (!isConflict(error)) throw error
        result.unchanged.push(id)
      }
    }
    return result
  }

  private describe(state: BulkTermState): BulkEvaluationPreview {
    const plan = planBulkEvaluation(state.rooms, state.confirmedGenders, state.candidates)
    const byId = new Map(state.candidates.map((row) => [row.applicationId, row]))
    const pick = (ids: string[]): EvaluationGroup => {
      const candidates = ids.map((id) => byId.get(id)!)
      return {
        ...breakdown(candidates),
        applications: candidates.map(({ applicationId, firstName, lastName }) => ({
          applicationId,
          name: `${firstName} ${lastName}`,
        })),
      }
    }
    return {
      selected: breakdown(state.candidates),
      confirm: pick(plan.confirm),
      rest: pick(plan.rest),
      freePlaces: computeAvailablePlaces(state.rooms, state.confirmedGenders),
      isShared: hasSharedRooms(state.rooms),
    }
  }

  private async load(
    user: Identity,
    eventId: string,
    termId: string,
    applicationIds: string[],
  ): Promise<{ organizationId: string; state: BulkTermState }> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    const state = await this.repository.findTermState(
      organizationId,
      eventId,
      termId,
      applicationIds,
    )
    if (!state) throw new AppException(HttpStatus.NOT_FOUND, "NOT_FOUND")
    return { organizationId, state }
  }
}

const isConflict = (error: unknown): boolean =>
  error instanceof HttpException && error.getStatus() === HttpStatus.CONFLICT
