import { Search } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Input } from "@/components/ui/input"
import { termTitle } from "@/lib/term-label"

import type {
  PaymentFilters,
  PaymentFilterTerms,
} from "@/features/event-overview/components/PaymentsOverview/lib/payment-filters"
import { PaymentFilterFields } from "@/features/event-overview/components/PaymentsOverview/PaymentFilterFields"
import { PaymentFiltersSheet } from "@/features/event-overview/components/PaymentsOverview/PaymentFiltersSheet"

/** The search and the filters of the payments table. */
export function PaymentsToolbar({
  filters,
  terms,
  onChange,
}: {
  filters: PaymentFilters
  terms: PaymentFilterTerms
  onChange: (filters: Partial<PaymentFilters>) => void
}) {
  const { t } = useTranslation("eventOverview")
  const { status, reminder, search, termId } = filters
  // Below lg what is applied shows as removable chips under the search (DESIGN.md, list filters on a phone).
  const selectedTerm = terms?.find((term) => term.id === termId)
  const chips = [
    ...(selectedTerm
      ? [{ key: "term", name: termTitle(selectedTerm), clear: () => onChange({ termId: "ALL" }) }]
      : []),
    ...(status === "ALL"
      ? []
      : [
          {
            key: "status",
            name: t(`paymentsOverview.statuses.${status}`),
            clear: () => onChange({ status: "ALL" }),
          },
        ]),
    ...(reminder === "ALL"
      ? []
      : [
          {
            key: "reminder",
            name: t(`paymentsOverview.reminders.${reminder}`),
            clear: () => onChange({ reminder: "ALL" }),
          },
        ]),
  ]
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative min-w-0 flex-1 lg:flex-none">
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          type="search"
          aria-label={t("paymentsOverview.search")}
          placeholder={t("paymentsOverview.search")}
          className="h-control w-full py-0 pl-control lg:w-72"
          value={search}
          onChange={(event) => onChange({ search: event.target.value })}
        />
      </div>
      <div className="hidden flex-wrap gap-2 lg:flex">
        <PaymentFilterFields
          isSheet={false}
          filters={filters}
          terms={terms}
          onChange={onChange}
        />
      </div>
      <PaymentFiltersSheet chips={chips}>
        <PaymentFilterFields
          isSheet
          filters={filters}
          terms={terms}
          onChange={onChange}
        />
      </PaymentFiltersSheet>
    </div>
  )
}
