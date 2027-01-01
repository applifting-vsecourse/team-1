import {
  ApplicationFilters,
  applicationList,
  ListedApplication,
} from "@/modules/overview/domain/application-list"
import { PaymentOverview } from "@/modules/overview/domain/payment-overview"

/**
 * The filter each attention card links to in the applications list. The counts below are
 * computed with these very filters, so a card and the list it opens never disagree (US-51).
 * Change requests are a view of their own (`?view=CHANGE_REQUESTS`), not a list filter.
 */
export const ATTENTION_FILTERS = {
  toEvaluate: { status: "TO_EVALUATE" },
  substitutes: { waitlist: "FREE_BED" },
  debt: { payment: "DEBT" },
  missingDocument: { document: "MISSING" },
} as const satisfies Record<string, ApplicationFilters>

export type Attention = {
  /** Applications with a term awaiting evaluation. */
  toEvaluateCount: number
  /** Waitlisted applications the organizer can approve now: manual evaluation, a free bed. */
  substituteCount: number
  /** Participants with a debt; the figures are those of the payments overview (US-45). */
  debt: { debtorCount: number; overdueCount: number; totalDebtCzk: number }
  /** Applications with a required document not handed in yet (D-394). */
  missingDocumentCount: number
  /** Change requests awaiting approval. */
  changeRequestCount: number
}

export function computeAttention(
  applications: ListedApplication[],
  payments: PaymentOverview,
  pendingChangeRequests: number,
): Attention {
  return {
    toEvaluateCount: applicationList(applications, ATTENTION_FILTERS.toEvaluate).length,
    substituteCount: applicationList(applications, ATTENTION_FILTERS.substitutes).length,
    debt: {
      debtorCount: payments.debtorCount,
      overdueCount: payments.overdueCount,
      totalDebtCzk: payments.totalDebtCzk,
    },
    missingDocumentCount: applicationList(applications, ATTENTION_FILTERS.missingDocument).length,
    changeRequestCount: pendingChangeRequests,
  }
}
