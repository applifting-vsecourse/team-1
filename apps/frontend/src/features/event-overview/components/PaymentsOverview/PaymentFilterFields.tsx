import { useTranslation } from "react-i18next"

import { termTitle } from "@/lib/term-label"

import {
  PAYMENT_STATUS_FILTERS,
  REMINDER_FILTERS,
  type PaymentFilters,
  type PaymentFilterTerms,
} from "@/features/event-overview/components/PaymentsOverview/lib/payment-filters"
import { PaymentFilterField } from "@/features/event-overview/components/PaymentsOverview/PaymentFilterField"

/** The term, status and reminder filters: in the toolbar from `lg`, in the bottom sheet below it. */
export function PaymentFilterFields({
  isSheet,
  filters,
  terms,
  onChange,
}: {
  isSheet: boolean
  filters: PaymentFilters
  terms: PaymentFilterTerms
  onChange: (filters: Partial<PaymentFilters>) => void
}) {
  const { t } = useTranslation("eventOverview")
  const id = (key: string) => `${isSheet ? "sheet" : "toolbar"}-payment-${key}`
  return (
    <>
      <PaymentFilterField
        id={id("term")}
        label={t("paymentsOverview.term")}
        isSheet={isSheet}
        value={filters.termId}
        options={[
          { value: "ALL", name: t("applications.allTerms") },
          ...(terms ?? []).map((term) => ({ value: term.id, name: termTitle(term) })),
        ]}
        onChange={(termId) => onChange({ termId })}
      />
      <PaymentFilterField
        id={id("status")}
        label={t("paymentsOverview.statusFilter")}
        isSheet={isSheet}
        value={filters.status}
        options={PAYMENT_STATUS_FILTERS.map((value) => ({
          value,
          name: t(`paymentsOverview.statuses.${value}`),
        }))}
        onChange={(status) => onChange({ status })}
      />
      <PaymentFilterField
        id={id("reminders")}
        label={t("paymentsOverview.reminderFilter")}
        isSheet={isSheet}
        value={filters.reminder}
        options={REMINDER_FILTERS.map((value) => ({
          value,
          name: t(`paymentsOverview.reminders.${value}`),
        }))}
        onChange={(reminder) => onChange({ reminder })}
      />
    </>
  )
}
