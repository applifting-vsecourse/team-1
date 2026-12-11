import {
  BulkCandidate,
  planBulkConfirmation,
} from "@/modules/applications/domain/bulk-confirmation"
import type { BulkDecision } from "@/modules/applications/domain/bulk-decision"
import { RoomCapacity } from "@/modules/applications/domain/capacity"
import { Gender } from "@/shared/domain/gender"

export const BULK_EVALUATION_REST_CHOICES = [
  "WAITLIST",
  "REJECT",
  "KEEP",
] as const satisfies readonly (BulkDecision | "KEEP")[]
export type BulkEvaluationRestChoice = (typeof BULK_EVALUATION_REST_CHOICES)[number]

export type BulkEvaluationPlan = {
  /** Fit into the free beds, in order of receipt. */
  confirm: string[]
  /** Do not fit, in order of receipt; the organizer decides what happens to them. */
  rest: string[]
}

/**
 * What evaluating the selected applications of a term in one step does (US-140): the ones that
 * fit into the free beds of their gender are confirmed in order of receipt (the same plan as the
 * bulk confirmation, US-107); the organizer chooses what happens to the rest.
 */
export function planBulkEvaluation(
  rooms: RoomCapacity[],
  confirmedGenders: Gender[],
  candidates: BulkCandidate[],
): BulkEvaluationPlan {
  const { confirmable, skipped } = planBulkConfirmation(rooms, confirmedGenders, candidates)
  return { confirm: confirmable, rest: skipped }
}
