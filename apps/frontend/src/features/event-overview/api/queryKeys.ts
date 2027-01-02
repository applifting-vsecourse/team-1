import { eventKeys, eventOverviewKeys } from "@/lib/queryKeys"

import type { ApplicationListFilters } from "@/features/event-overview/api/applications"

const all = eventOverviewKeys.all

/** Keys of the event overview; `eventOverviewKeys.all()` (`lib/queryKeys.ts`) refreshes all of it. */
export const overviewKeys = {
  all,
  /** Under the event, not the overview: the rooms pages refresh it with the event. */
  occupancy: (eventId: string) => [...eventKeys.detail(eventId), "occupancy"] as const,
  attention: (eventId: string) => [...all(), "attention", eventId] as const,
  emailDeliveryIssues: (eventId: string) => [...all(), "emailDeliveryIssues", eventId] as const,
  applicationLists: (eventId: string) => [...all(), "applications", eventId] as const,
  applications: (eventId: string, filters: ApplicationListFilters) =>
    [...overviewKeys.applicationLists(eventId), filters] as const,
  applicationHistory: (applicationId: string, page: number, upTo?: string) =>
    [...all(), "applicationHistory", applicationId, page, upTo] as const,
  termStatuses: (applicationId: string) => [...all(), "termStatuses", applicationId] as const,
  termChangeOptions: (applicationId: string) =>
    [...all(), "termChangeOptions", applicationId] as const,
  /** `isAddOnly`: the "add a term" preview and the plain change preview must not share a cache. */
  termChangePreview: (applicationId: string, termIds: readonly string[], isAddOnly: boolean) =>
    [...all(), "termChangePreview", applicationId, termIds, isAddOnly] as const,
  withdrawalPreviews: () => [...all(), "withdrawalPreview"] as const,
  withdrawalPreview: (applicationId: string, termIds: readonly string[]) =>
    [...overviewKeys.withdrawalPreviews(), applicationId, termIds] as const,
  /** The payments of an event (`paymentOverview`) or of one application (`payments`). */
  payments: () => [...all(), "payments"] as const,
  paymentsOf: (id: string) => [...overviewKeys.payments(), id] as const,
  applicationOwner: (id: string) => [...overviewKeys.paymentsOf(id), "owner"] as const,
  overpayments: (eventId: string) => [...overviewKeys.paymentsOf(eventId), "overpayments"] as const,
  /** Position 1 of the key; the refresh after a write skips it (`RefreshAfterWrite`). */
  correctionPreviewSegment: "correctionPreview",
  correctionPreview: (
    applicationId: string,
    receiptId: string | undefined,
    amountCzk: number,
    termId: string | undefined,
  ) => [...all(), "correctionPreview", applicationId, receiptId, amountCzk, termId] as const,
  paymentPreview: (applicationId: string, amountCzk?: number, termId?: string) =>
    [...overviewKeys.paymentsOf(applicationId), "preview", amountCzk, termId] as const,
  /** Position 1 of the key; the refresh after a refund skips it, or it would preview it again. */
  refundPreviewSegment: "refundPreview",
  refundPreview: (applicationId: string, amountCzk: number, termId: string) =>
    [...all(), "refundPreview", applicationId, amountCzk, termId] as const,
  paymentBankCandidates: (applicationId: string, amountCzk?: number, termId?: string) =>
    [...overviewKeys.paymentsOf(applicationId), "bankCandidates", amountCzk, termId] as const,
  unmatchedTransactions: (eventId: string) => [...all(), "unmatchedTransactions", eventId] as const,
  applicationCandidates: (
    eventId: string,
    transactionId: string,
    amountCents: number,
    query: string,
  ) => [...all(), "applicationCandidates", eventId, transactionId, amountCents, query] as const,
  bulkEvaluationPreview: (eventId: string, termId: string, applicationIds: readonly string[]) =>
    [...all(), "bulkEvaluationPreview", eventId, termId, applicationIds] as const,
  substitutes: (eventId: string, termId: string) =>
    [...all(), "substitutes", eventId, termId] as const,
  substituteProposals: (eventId: string) => [...all(), "substituteProposals", eventId] as const,
  substituteHistory: (eventId: string, termId: string) =>
    [...all(), "substituteHistory", eventId, termId] as const,
  changeRequests: (eventId: string) => [...all(), "change-requests", eventId] as const,
  changeRequest: (eventId: string, requestId: string) =>
    [...all(), "change-request", eventId, requestId] as const,
  changeRequestReview: (eventId: string, requestId: string, reviewId: string) =>
    [...overviewKeys.changeRequest(eventId, requestId), "review", reviewId] as const,
}
