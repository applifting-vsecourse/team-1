import { ApplicationTermStatus } from "@/modules/applications/domain/evaluation"
import {
  computeRefundableAmount,
  computeTermDue,
  computeTermPaid,
} from "@/modules/applications/domain/pricing"
import { CostAmounts, countsParticipation } from "./cost-item"

export type EventResultTerm = {
  status: ApplicationTermStatus
  priceCzk: number
  payments: { amountCzk: number }[]
}

export type EventResult = {
  collected: number
  costs: number
  paid: number
  remaining: number
  balance: number
  overpayments: number
}

/** Actual receipts are capped separately for each application in a term (D-210). */
export function eventResult(terms: EventResultTerm[], total: CostAmounts): EventResult {
  let collected = 0
  let overpayments = 0
  for (const term of terms) {
    const due = computeTermDue(term)
    const paid = computeTermPaid(term.payments)
    if (countsParticipation(term.status)) collected += Math.min(due, paid)
    overpayments += computeRefundableAmount(due, paid)
  }

  const costs = total.forecast
  return {
    collected,
    costs,
    paid: total.paid,
    remaining: total.forecast - total.paid,
    balance: collected - costs,
    overpayments,
  }
}
