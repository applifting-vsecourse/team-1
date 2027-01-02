import { todayInPrague } from "@/modules/applications/domain/waitlist-expiry"
import { canChangeImmediately } from "@/modules/events/domain/cancellation-start"
import { ApplicationTermStatus, EvaluatedTerm, EvaluationStatus } from "./evaluation"
import {
  computeAmountOwed,
  computeRefundableAmount,
  computeTermOwed,
  computeTermPaid,
} from "./pricing"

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

export type TermChangeOutcome = Pick<EvaluatedTerm, "termId" | "status">

export function matchesTermChangePreview(
  expected: readonly TermChangeOutcome[],
  evaluated: readonly TermChangeOutcome[],
): boolean {
  const byTerm = new Map(expected.map(({ termId, status }) => [termId, status]))
  return (
    expected.length === evaluated.length &&
    evaluated.every(({ termId, status }) => byTerm.get(termId) === status)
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
