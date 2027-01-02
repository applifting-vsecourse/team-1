import { Locale } from "@/core/email/locale"
import { todayInPrague } from "@/modules/applications/domain/waitlist-expiry"
import { canChangeImmediately } from "@/modules/events/domain/cancellation-start"
import { Gender } from "@/shared/domain/gender"
import { sameSelection } from "./change-request"
import { ApplicationTermStatus, EvaluatedTerm, EvaluationStatus } from "./evaluation"
import { EvaluationMode } from "./evaluation-mode"
import {
  computeAmountOwed,
  computeRefundableAmount,
  computeTermOwed,
  computeTermPaid,
} from "./pricing"
import { termAcceptsSelection } from "./term-selection-window"

export type ParticipantTermOption = {
  id: string
  name: string | null
  startsOn: string
  endsOn: string
  priceCzk: number
  /** Projected debt if this term is added now, evaluated by the domain. */
  owedAfterChangeCzk: number
  statusAfterChange?: EvaluationStatus
  paidCzk: number
  owedBeforeCancellationCzk: number
  owedAfterCancellationCzk: number
  overpaymentAfterCancellationCzk: number
  selected: boolean
  canReplace: boolean
}

export type ParticipantChangeOptions = {
  canChangeImmediately: boolean
  terms: ParticipantTermOption[]
}

type TermChangeOutcome = Pick<EvaluatedTerm, "termId" | "status">
type TermStatusSnapshot = { termId: string; status: ApplicationTermStatus }

export type ParticipantTermChange = {
  termIds: string[]
  expectedCurrentTermIds?: string[]
  expectedOutcomes?: TermChangeOutcome[]
  expectedRemovedTerms?: TermChangeOutcome[]
}

type CurrentTerm = TermStatusSnapshot & {
  id: string
  term: { startsOn: Date; endsOn: Date }
  payments: { amountCzk: number }[]
}

export type TermChangeApplication = {
  id: string
  organizationId: string
  eventId: string
  userId: string | null
  firstName: string
  lastName: string
  birthDate: Date
  gender: Gender
  email: string
  locale: Locale
  number: number
  accessToken: string
  event: {
    name: string
    cancellationStartsOn: Date | null
    evaluationMode: EvaluationMode
    paymentsEnabled: boolean
    organization: { name: string; bankAccount: string }
  }
  terms: CurrentTerm[]
}

export type TermChangePlan = {
  added: EvaluatedTerm[]
  removed: CurrentTerm[]
}

// The client names the terms to keep. A concurrent addition would otherwise be cancelled too.
export function currentTermSelection(
  terms: readonly TermStatusSnapshot[],
  expectedIds?: string[],
): string[] | null {
  const ids = terms.filter(({ status }) => status !== "CANCELLED").map(({ termId }) => termId)
  return expectedIds && !sameSelection(expectedIds, ids) ? null : ids
}

export type TermRequestOptions = {
  offered: { startsOn: Date; endsOn: Date }[]
  hasPendingRequest: boolean
}

export function rejectTermRequest(
  terms: readonly Pick<CurrentTerm, "termId" | "status" | "term">[],
  currentIds: string[],
  requestedIds: string[],
  { offered, hasPendingRequest }: TermRequestOptions,
  now: Date,
):
  | "INVALID_STATUS_TRANSITION"
  | "VALIDATION_FAILED"
  | "TERM_STARTED"
  | "CHANGE_REQUEST_PENDING"
  | null {
  const requested = new Set(requestedIds)
  const removed = terms.filter((row) => row.status !== "CANCELLED" && !requested.has(row.termId))
  if (removed.some((row) => row.status === "ARCHIVED")) return "INVALID_STATUS_TRANSITION"
  const added = requestedIds.filter((id) => !currentIds.includes(id))
  if (
    currentIds.length === 0 ||
    sameSelection(currentIds, requestedIds) ||
    terms.some((row) => row.status === "CANCELLED" && requested.has(row.termId)) ||
    offered.length !== added.length
  ) {
    return "VALIDATION_FAILED"
  }

  const today = todayInPrague(now)
  if (
    added.length > 0 &&
    (removed.some(({ term }) => !termAcceptsSelection(term, today, false)) ||
      offered.some((term) => !termAcceptsSelection(term, today, false)))
  ) {
    return "TERM_STARTED"
  }
  return hasPendingRequest ? "CHANGE_REQUEST_PENDING" : null
}

type TermChangeState = {
  added: readonly TermChangeOutcome[]
  removed: readonly TermStatusSnapshot[]
}

export function matchesTermChangePreview(
  preview: Pick<ParticipantTermChange, "expectedOutcomes" | "expectedRemovedTerms">,
  { added, removed }: TermChangeState,
): boolean {
  if (!matchesTermStatuses(preview.expectedOutcomes ?? [], added)) return false
  // A standalone cancellation has no replacement preview. A swap must match both sides.
  return added.length === 0 || matchesTermStatuses(preview.expectedRemovedTerms ?? [], removed)
}

function matchesTermStatuses(
  expected: readonly TermChangeOutcome[],
  actual: readonly TermStatusSnapshot[],
): boolean {
  const byTerm = new Map(expected.map(({ termId, status }) => [termId, status]))
  return (
    expected.length === actual.length &&
    actual.every(({ termId, status }) => byTerm.get(termId) === status)
  )
}

/** Payment impact of newly added terms, calculated in the write transaction. */
export type ParticipantTermChangeResult = {
  addedTerms: { termId: string; owedCzk: number }[]
}

/** One Prague calendar day controls both the options and the write. */
export function participantChangeAllowed(startsOn: Date | null, now: Date): boolean {
  return canChangeImmediately(startsOn, todayInPrague(now))
}

/** Cancelling a term removes its due amount, while recorded payments stay with it. */
export function cancellationPaymentImpact(
  payments: { amountCzk: number }[],
  term: { status: ApplicationTermStatus; priceCzk: number },
): Pick<
  ParticipantTermOption,
  | "paidCzk"
  | "owedBeforeCancellationCzk"
  | "owedAfterCancellationCzk"
  | "overpaymentAfterCancellationCzk"
> {
  const paidCzk = computeTermPaid(payments)
  return {
    paidCzk,
    owedBeforeCancellationCzk: Math.max(0, computeTermOwed(term, payments)),
    owedAfterCancellationCzk: Math.max(0, computeAmountOwed(0, paidCzk)),
    overpaymentAfterCancellationCzk: computeRefundableAmount(0, paidCzk),
  }
}
