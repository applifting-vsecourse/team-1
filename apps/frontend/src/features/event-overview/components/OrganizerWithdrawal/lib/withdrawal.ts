import type { WithdrawnTerm } from "@/features/event-overview/api/termWithdrawal"

/**
 * The withdrawn terms hold no bed and owe no money: a single waitlisted or not yet evaluated
 * term without any payment (D-226).
 */
export function hasNoBedImpact(rows: WithdrawnTerm[]): boolean {
  const [row] = rows
  return (
    row !== undefined &&
    rows.length === 1 &&
    !row.hasFinancialImpact &&
    row.paidCzk === 0 &&
    row.debtCzk === 0 &&
    row.overpaymentCzk === 0
  )
}
