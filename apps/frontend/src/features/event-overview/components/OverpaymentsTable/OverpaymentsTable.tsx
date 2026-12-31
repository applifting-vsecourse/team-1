import { useTranslation } from "react-i18next"

import { EmptyState } from "@/components/molecules/EmptyState"
import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { usePagination } from "@/hooks/usePagination"

import type { Overpayment } from "@/features/event-overview/api/overpayments"
import { OverpaymentRow } from "@/features/event-overview/components/OverpaymentsTable/OverpaymentRow"
import { PaymentListPagination } from "@/features/event-overview/components/PaymentListPagination"
import { overpaymentRowKey } from "@/features/event-overview/lib/overpayment-selection"

// Figma: Přehled nevrácených přeplatků · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=23402-93403 (360 px: 23402-93706)
export function OverpaymentsTable({
  eventId,
  entries,
  isFiltered,
  page,
  onPageChange,
  refundedKey,
  onRefund,
}: {
  eventId: string
  entries: Overpayment[]
  isFiltered: boolean
  page: number
  onPageChange: (page: number) => void
  refundedKey: string | null
  onRefund: (entry: Overpayment) => void
}) {
  const { t } = useTranslation("eventOverview")
  const { pageItems, ...pagination } = usePagination(entries, "", undefined, {
    page,
    setPage: onPageChange,
  })
  return entries.length > 0 ? (
    <div className="flex flex-col gap-4 md:gap-0 md:overflow-hidden md:rounded-lg md:border md:border-border-strong md:bg-card">
      <Table className="block w-full md:table">
        <caption className="sr-only">{t("overpayments.title")}</caption>
        <TableHeader className="sr-only md:not-sr-only md:table-header-group">
          <TableRow>
            <TableHead className="h-12 px-4 md:pl-6">{t("overpayments.participant")}</TableHead>
            <TableHead className="px-3 xl:px-4">{t("overpayments.term")}</TableHead>
            <TableHead className="px-3 xl:px-4">{t("overpayments.status")}</TableHead>
            <TableHead className="px-3 text-right xl:px-4">{t("overpayments.amount")}</TableHead>
            <TableHead className="px-3 xl:px-4">{t("overpayments.variableSymbol")}</TableHead>
            <TableHead className="px-3 xl:px-4">
              <span className="sr-only">{t("overpayments.refund")}</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody className="grid gap-4 md:table-row-group">
          {pageItems.map((entry) => (
            <OverpaymentRow
              key={overpaymentRowKey(entry)}
              eventId={eventId}
              entry={entry}
              isRefunded={refundedKey === overpaymentRowKey(entry)}
              onRefund={() => onRefund(entry)}
            />
          ))}
        </TableBody>
      </Table>
      <PaymentListPagination
        {...pagination}
        onPageChange={pagination.setPage}
      />
    </div>
  ) : (
    <EmptyState
      title={t(isFiltered ? "overpayments.noMatches" : "overpayments.emptyTitle")}
      message={isFiltered ? undefined : t("overpayments.emptyDescription")}
    />
  )
}
