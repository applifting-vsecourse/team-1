import { useRef } from "react"
import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { Seo } from "@/components/atoms/Seo"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { SectionHeader } from "@/components/molecules/SectionHeader"
import { formatDate } from "@/lib/date"

import { paymentOverviewQueryOptions } from "@/features/event-overview/api/paymentOverview"
import { PaymentOverviewList } from "@/features/event-overview/components/PaymentOverviewList/PaymentOverviewList"
import { PaymentReminderBar } from "@/features/event-overview/components/PaymentReminderBar"
import { PaymentReminderDialog } from "@/features/event-overview/components/PaymentReminderDialog"
import { usePaymentsView } from "@/features/event-overview/components/PaymentsOverview/hooks/usePaymentsView"
import { useRowPayment } from "@/features/event-overview/components/PaymentsOverview/hooks/useRowPayment"
import {
  filterPayments,
  hasPaymentFilters,
  type PaymentFilterTerms,
} from "@/features/event-overview/components/PaymentsOverview/lib/payment-filters"
import { PaymentsActions } from "@/features/event-overview/components/PaymentsOverview/PaymentsActions"
import { PaymentsListHeader } from "@/features/event-overview/components/PaymentsOverview/PaymentsListHeader"
import { PaymentsToolbar } from "@/features/event-overview/components/PaymentsOverview/PaymentsToolbar"
import { PaymentTiles } from "@/features/event-overview/components/PaymentsOverview/PaymentTiles"
import { PaymentsViewNavigation } from "@/features/event-overview/components/PaymentsViewNavigation"
import { RowPaymentEditor } from "@/features/event-overview/components/RowPaymentEditor"
import {
  MAX_REMINDER_SELECTION,
  usePaymentReminderSelection,
} from "@/features/event-overview/hooks/usePaymentReminderSelection"
import { usePaymentsSpreadsheetExport } from "@/features/event-overview/hooks/usePaymentsSpreadsheetExport"

// Figma (Design system v2): #800 / Platby · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28045-16842 (360 px: node-id=28045-17214)
// Figma (Design system v2): Payments export · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27789-254586 (360 px: 28024-24620)
// Figma v2: US-45 Všechny platby · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=20544-42470 (360 px: node-id=20544-42849)
export function PaymentsOverviewPage({
  eventId,
  terms,
}: {
  eventId: string
  terms: PaymentFilterTerms
}) {
  const { t } = useTranslation("eventOverview")
  const { data, isPending, error, refetch } = useQuery(paymentOverviewQueryOptions(eventId))
  const { filters, setFilters, showOnly, page, setPage } = usePaymentsView(eventId, terms)
  const listCard = useRef<HTMLDivElement>(null)
  const rowPayment = useRowPayment(listCard)
  const allEntries = data?.entries ?? []
  const entries = filterPayments(allEntries, filters)
  const spreadsheet = usePaymentsSpreadsheetExport(entries)
  const selection = usePaymentReminderSelection(entries)

  if (isPending || error) {
    return (
      <section className="flex flex-col gap-6">
        <Seo title={t("paymentsOverview.title")} />
        <SectionHeader
          isTitleHidden
          title={t("paymentsOverview.title")}
        />
        <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center">
          <PaymentsViewNavigation
            eventId={eventId}
            view="payments"
          />
        </div>
        {isPending ? (
          <LoadingState />
        ) : (
          <ErrorState
            title={t("paymentsOverview.error")}
            error={error}
            onRetry={() => void refetch()}
          />
        )}
      </section>
    )
  }

  return (
    <section className="flex flex-col gap-6">
      <Seo title={t("paymentsOverview.title")} />
      <SectionHeader
        isTitleHidden
        title={t("paymentsOverview.title")}
      />
      <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center">
        <PaymentsViewNavigation
          eventId={eventId}
          view="payments"
        />
        <PaymentsActions
          eventId={eventId}
          spreadsheet={spreadsheet}
        />
        {data.lastStatementUploadedAt ? (
          <p className="text-right text-sm text-muted-foreground lg:w-full">
            {t("paymentsOverview.lastStatement", {
              date: formatDate(data.lastStatementUploadedAt),
            })}
          </p>
        ) : null}
      </div>
      <PaymentTiles
        overview={data}
        onShow={showOnly}
      />
      <PaymentsToolbar
        filters={filters}
        terms={terms}
        onChange={setFilters}
      />
      {selection.selected.length > 0 ? (
        <PaymentReminderBar
          count={selection.selected.length}
          debtCzk={selection.selected.reduce((sum, entry) => sum + entry.amountOwedCzk, 0)}
          onClear={selection.clear}
          isLimited={selection.selected.length >= MAX_REMINDER_SELECTION}
          onSend={selection.openDialog}
        />
      ) : null}
      {selection.isDialogOpen ? (
        <PaymentReminderDialog
          eventId={eventId}
          entries={selection.selected}
          onClose={selection.closeDialog}
          onDone={selection.finish}
        />
      ) : null}
      <div
        ref={listCard}
        tabIndex={-1}
        className="overflow-hidden rounded-lg border border-border-strong bg-card outline-none"
      >
        <PaymentsListHeader
          entries={entries}
          isFiltered={hasPaymentFilters(filters)}
          canSelect={allEntries.some((entry) => entry.reminderPending)}
          isSelecting={selection.isSelecting}
          onClearFilters={() => showOnly({})}
          onToggleSelecting={selection.toggleSelecting}
        />
        {entries.length === 0 ? (
          <p className="border-t px-4 py-8 text-center text-muted-foreground">
            {t(
              data.entries.length === 0
                ? "paymentsOverview.noApplications"
                : "paymentsOverview.empty",
            )}
          </p>
        ) : (
          <PaymentOverviewList
            entries={entries}
            eventId={eventId}
            selection={selection}
            page={page}
            onPageChange={setPage}
            onRecord={rowPayment.open}
          />
        )}
      </div>
      {rowPayment.entry ? (
        <RowPaymentEditor
          applicationId={rowPayment.entry.applicationId}
          termId={rowPayment.entry.termId}
          type={rowPayment.entry.amountOwedCzk < 0 ? "refund" : "payment"}
          isFromPayments
          onClose={rowPayment.close}
          onStale={refetch}
          onCloseAutoFocus={rowPayment.returnFocus}
        />
      ) : null}
    </section>
  )
}
