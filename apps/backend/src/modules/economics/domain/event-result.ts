import { ApplicationTermStatus } from "@/modules/applications/domain/evaluation"
import {
  computeAmountOwed,
  computeRefundableAmount,
  computeTermDue,
  computeTermPaid,
} from "@/modules/applications/domain/pricing"
import { CostAmounts, countsParticipation } from "./cost-item"

export type EventResultTerm = {
  status: ApplicationTermStatus
  priceCzk: number
  payments: { amountCzk: number }[]
  /** The amount kept of a cancelled term (D-266); 0 without one. */
  retainedCzk?: number
}

export type EventResult = {
  collected: number
  expectedIncome: number
  expectedBalance: number
  /** Income items, kept apart from what the participants paid (D-210). */
  otherIncome: number
  costs: number
  paid: number
  remaining: number
  balance: number
  overpayments: number
}

/** Actual receipts are capped separately for each application in a term (D-210). */
export function eventResult(
  terms: EventResultTerm[],
  total: CostAmounts,
  incomes: { amount: number }[],
): EventResult {
  let collected = 0
  let confirmedDebt = 0
  let overpayments = 0
  for (const term of terms) {
    const due = computeTermDue(term)
    const paid = computeTermPaid(term.payments)
    if (countsParticipation(term.status)) collected += Math.min(due, paid)
    if (term.status === "CONFIRMED") confirmedDebt += Math.max(0, computeAmountOwed(due, paid))
    overpayments += computeRefundableAmount(due, paid, term.retainedCzk ?? 0)
  }

  const otherIncome = incomes.reduce((sum, income) => sum + income.amount, 0)
  const costs = total.forecast
  const expectedIncome = collected + confirmedDebt
  return {
    collected,
    expectedIncome,
    expectedBalance: expectedIncome + otherIncome - costs,
    otherIncome,
    costs,
    paid: total.paid,
    remaining: total.forecast - total.paid,
    balance: collected + otherIncome - costs,
    overpayments,
  }
}
