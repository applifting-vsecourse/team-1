import type { TermStatus, TermStatusDetail } from "@/features/event-overview/api/termStatus"

/**
 * The statuses the dialog offers. A confirmed term goes to the waitlist only with a debt, and it is
 * never cancelled here: the withdrawal does that.
 */
export const offeredStatuses = (
  term: Pick<TermStatusDetail, "allowedStatuses" | "status" | "owedCzk">,
): TermStatus[] =>
  term.allowedStatuses.filter(
    (status) =>
      (status !== "WAITLISTED" || term.status !== "CONFIRMED" || term.owedCzk > 0) &&
      (term.status !== "CONFIRMED" || status !== "CANCELLED"),
  )
