import type { TFunction } from "i18next"

import type { ApplicationsSearch } from "@/features/event-overview/lib/applications-search"

type FilterKey = "status" | "waitlist" | "payment" | "term" | "accommodation" | "document"
export type FilterOption = {
  key: FilterKey
  label: string
  all: string
  values: { id: string; name: string }[]
  /** Fixed by the chosen view (waitlist, queue): another value would find nothing. */
  isLocked?: boolean
}

/** The filters the list offers in its view, in the order of the toolbar. */
export function applicationFilterOptions({
  t,
  filters,
  terms,
  hasPayments,
  hasDocuments,
}: {
  t: TFunction<"eventOverview">
  filters: ApplicationsSearch
  terms: { id: string; name: string }[]
  hasPayments: boolean
  hasDocuments: boolean
}): FilterOption[] {
  const isStatusLocked = filters.status === "TO_EVALUATE" || filters.status === "WAITLISTED"
  return [
    { key: "term", label: t("applications.term"), all: t("applications.allTerms"), values: terms },
    {
      key: "status",
      label: t("applications.status"),
      all: t("applications.allStatuses"),
      isLocked: isStatusLocked,
      values: [
        { id: "TO_EVALUATE", name: t("applications.toEvaluate") },
        { id: "CONFIRMED", name: t("applications.confirmed") },
        { id: "WAITLISTED", name: t("applications.waitlisted") },
        { id: "CANCELLED", name: t("applications.cancelled") },
      ],
    },
    // Only in the waitlist view; the card "Náhradníci k vyřešení" opens it set to a free bed.
    ...(filters.status === "WAITLISTED"
      ? [
          {
            key: "waitlist" as const,
            label: t("applications.waitlistFilter"),
            all: t("applications.allWaitlisted"),
            values: [{ id: "FREE_BED", name: t("applications.waitlistFreeBed") }],
          },
        ]
      : []),
    ...(hasPayments
      ? [
          {
            key: "payment" as const,
            label: t("applications.paymentFilter"),
            all: t("applications.allPayments"),
            values: [
              { id: "DEBT", name: t("applications.debt") },
              { id: "NOTHING_DUE", name: t("applications.nothingDue") },
              { id: "UNPAID", name: t("applications.unpaid") },
              { id: "PARTIALLY_PAID", name: t("applications.partial") },
              { id: "PAID", name: t("applications.paid") },
              { id: "OVERPAID", name: t("applications.overpaid") },
            ],
          },
        ]
      : []),
    // Who asked to settle the accommodation individually.
    {
      key: "accommodation",
      label: t("applications.accommodation"),
      all: t("applications.allAccommodation"),
      values: [{ id: "INDIVIDUAL", name: t("applications.accommodationIndividual") }],
    },
    // Who still owes a required document (D-394).
    ...(hasDocuments
      ? [
          {
            key: "document" as const,
            label: t("applications.documents"),
            all: t("applications.allDocuments"),
            values: [{ id: "MISSING", name: t("applications.documentMissing") }],
          },
        ]
      : []),
  ]
}

export type ActiveFilter = { key: keyof ApplicationsSearch; name: string }

/** The filters that can be removed one by one. A locked one is part of the view, so it is left out. */
export function activeApplicationFilters(
  options: FilterOption[],
  filters: ApplicationsSearch,
): ActiveFilter[] {
  return options.flatMap((option) => {
    const value = filters[option.key]
    return value && !option.isLocked
      ? [
          {
            key: option.key,
            name: option.values.find((item) => item.id === value)?.name ?? option.label,
          },
        ]
      : []
  })
}

/** The filters without one of them; its key is gone, not left as undefined. */
export function withoutFilter(
  filters: ApplicationsSearch,
  key: keyof ApplicationsSearch,
): ApplicationsSearch {
  const next = { ...filters }
  delete next[key]
  return next
}
