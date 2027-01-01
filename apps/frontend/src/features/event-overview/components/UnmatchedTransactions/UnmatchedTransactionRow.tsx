import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { TableCell, TableRow } from "@/components/ui/table"
import { applicationPaymentsLink } from "@/lib/application-detail-link"
import { formatDate } from "@/lib/date"
import { formatCurrencyAmount } from "@/lib/money"

import type { OnAssigned, UnmatchedTransaction } from "@/features/event-overview/api/bankStatements"
import { MobileTransactionLabel } from "@/features/event-overview/components/UnmatchedTransactions/MobileTransactionLabel"
import { UnmatchedTransactionPanel } from "@/features/event-overview/components/UnmatchedTransactions/UnmatchedTransactionPanel"

type UnmatchedTransactionRowProps = {
  eventId: string
  row: UnmatchedTransaction
  /** The panel to assign the payment is asked for under this row. */
  isSelected: boolean
  onOpen: () => void
  onAssigned?: OnAssigned
  onClose: () => void
}

/** A payment the import matched to no term; below md a card. */
export function UnmatchedTransactionRow({
  eventId,
  row,
  isSelected,
  onOpen,
  onAssigned,
  onClose,
}: UnmatchedTransactionRowProps) {
  const { t } = useTranslation("eventOverview")
  // Only a payment in whole crowns can be assigned by hand.
  const isAssignable = row.currency === "CZK" && row.amountCents % 100 === 0
  // A re-import can change that under an open panel: it closes and the choice is dropped.
  const isOpen = isAssignable && isSelected
  return (
    <>
      <TableRow
        className={
          isOpen
            ? "bg-accent hover:bg-accent max-md:flex max-md:flex-col"
            : "max-md:flex max-md:flex-col"
        }
      >
        <TableCell className="px-4 py-4">
          <MobileTransactionLabel>{t("bankStatement.unmatchedList.date")}</MobileTransactionLabel>
          {formatDate(row.bookedOn)}
        </TableCell>
        <TableCell className="px-4 py-4">
          <MobileTransactionLabel>
            {t("bankStatement.unmatchedList.variableSymbol")}
          </MobileTransactionLabel>
          {row.variableSymbol ?? "–"}
        </TableCell>
        <TableCell className="px-4 py-4">
          <MobileTransactionLabel>{t("bankStatement.unmatchedList.amount")}</MobileTransactionLabel>
          {/* Cents stay visible: a statement amount is not rounded to whole crowns. */}
          <span className="whitespace-nowrap tabular-nums">
            {formatCurrencyAmount(row.amountCents / 100, row.currency)}
          </span>
        </TableCell>
        <TableCell className="px-4 py-4 whitespace-normal">
          <MobileTransactionLabel>{t("bankStatement.unmatchedList.payer")}</MobileTransactionLabel>
          {row.counterpartyName}
          {row.message ? <span className="block text-muted-foreground">{row.message}</span> : null}
          {!row.counterpartyName && !row.message ? <span className="md:hidden">–</span> : null}
        </TableCell>
        <TableCell className="px-4 py-4 whitespace-normal">
          <MobileTransactionLabel>{t("bankStatement.unmatchedList.reason")}</MobileTransactionLabel>
          {t(`bankStatement.unmatchedList.reasons.${row.reason}`)}
        </TableCell>
        <TableCell className="px-4 py-4">
          {row.applicationId && row.applicantName ? (
            <>
              <MobileTransactionLabel>
                {t("bankStatement.unmatchedList.application")}
              </MobileTransactionLabel>
              <Link
                {...applicationPaymentsLink(eventId, row.applicationId, "import")}
                className="flex min-h-control items-center font-medium text-link hover:underline"
              >
                {row.applicantName}
              </Link>
            </>
          ) : null}
          {isAssignable && !isOpen ? (
            <Button
              variant="outline"
              size="sm"
              onClick={onOpen}
              aria-label={`${t("bankStatement.unmatchedList.assign")} ${row.counterpartyName ?? row.variableSymbol ?? ""}`.trim()}
            >
              {t("bankStatement.unmatchedList.assign")}
            </Button>
          ) : null}
        </TableCell>
      </TableRow>
      {isOpen ? (
        <TableRow className="hover:bg-transparent max-md:block">
          <TableCell
            colSpan={6}
            className="px-4 py-6 whitespace-normal"
          >
            <UnmatchedTransactionPanel
              eventId={eventId}
              transaction={row}
              onAssigned={onAssigned}
              onClose={onClose}
            />
          </TableCell>
        </TableRow>
      ) : null}
    </>
  )
}
