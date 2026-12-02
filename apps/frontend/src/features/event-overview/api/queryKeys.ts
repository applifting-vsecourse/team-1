import { eventKeys, eventOverviewKeys } from "@/lib/queryKeys"

import type { ApplicationsSearch } from "@/features/event-overview/lib/applications-search"

const all = eventOverviewKeys.all

/** Keys of the event overview; `eventOverviewKeys.all()` (`lib/queryKeys.ts`) refreshes all of it. */
export const overviewKeys = {
  all,
  /** Under the event, not the overview: the rooms pages refresh it with the event. */
  occupancy: (eventId: string) => [...eventKeys.detail(eventId), "occupancy"] as const,
  attention: (eventId: string) => [...all(), "attention", eventId] as const,
  applications: (eventId: string, filters: ApplicationsSearch) =>
    [...all(), "applications", eventId, filters] as const,
  applicationHistory: (applicationId: string) =>
    [...all(), "applicationHistory", applicationId] as const,
  termStatuses: (applicationId: string) => [...all(), "termStatuses", applicationId] as const,
  termChangeOptions: (applicationId: string) =>
    [...all(), "termChangeOptions", applicationId] as const,
  termChangePreview: (applicationId: string, termIds: readonly string[]) =>
    [...all(), "termChangePreview", applicationId, termIds] as const,
  withdrawalPreviews: () => [...all(), "withdrawalPreview"] as const,
  withdrawalPreview: (applicationId: string, termIds: readonly string[]) =>
    [...overviewKeys.withdrawalPreviews(), applicationId, termIds] as const,
  /** The payments of an event (`paymentOverview`) or of one application (`payments`). */
  payments: () => [...all(), "payments"] as const,
  paymentsOf: (id: string) => [...overviewKeys.payments(), id] as const,
  overpayments: (eventId: string) => [...overviewKeys.paymentsOf(eventId), "overpayments"] as const,
  /** Position 1 of the key; the refresh after a write skips it (`RefreshAfterWrite`). */
  correctionPreviewSegment: "correctionPreview",
  correctionPreview: (
    applicationId: string,
    receiptId: string | undefined,
    amountCzk: number,
    termId: string | undefined,
  ) => [...all(), "correctionPreview", applicationId, receiptId, amountCzk, termId] as const,
  unmatchedTransactions: (eventId: string) => [...all(), "unmatchedTransactions", eventId] as const,
  applicationCandidates: (
    eventId: string,
    transactionId: string,
    amountCents: number,
    query: string,
  ) => [...all(), "applicationCandidates", eventId, transactionId, amountCents, query] as const,
  bulkConfirmationPreview: (eventId: string, termId: string, applicationIds: readonly string[]) =>
    [...all(), "bulkConfirmationPreview", eventId, termId, applicationIds] as const,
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
}
