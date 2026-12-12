import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { MoneyAmount } from "@/components/atoms/MoneyAmount"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { TableCell, TableRow } from "@/components/ui/table"
import { termDates } from "@/lib/term-label"
import { cn } from "@/lib/utils"

import type { Overpayment } from "@/features/event-overview/api/overpayments"

export function OverpaymentRow({
  eventId,
  entry,
  isRefunded,
  onRefund,
}: {
  eventId: string
  entry: Overpayment
  isRefunded: boolean
  onRefund: () => void
}) {
  const { t } = useTranslation("eventOverview")
  const name = `${entry.firstName} ${entry.lastName}`
  return (
    <TableRow
      className={cn(
        "grid gap-4 rounded-lg border bg-card p-4 max-md:last:border-b md:table-row md:rounded-none md:border-x-0 md:border-t-0 md:p-0",
        isRefunded && "bg-accent",
      )}
    >
      <TableCell className="p-0 wrap-anywhere whitespace-normal md:py-4 md:pr-3 md:pl-6 xl:pr-4">
        <span className="text-2xl font-bold md:text-sm md:font-semibold">{name}</span>
        <span className="block text-sm text-muted-foreground">#{entry.applicationNumber}</span>
      </TableCell>
      <TableCell className="p-0 whitespace-normal md:px-3 md:py-4 md:text-muted-foreground xl:px-4">
        {entry.termName ? (
          <>
            <span className="md:block">{entry.termName}</span>
            <span className="md:hidden"> · </span>
          </>
        ) : null}
        <span className="md:block">{termDates(entry)}</span>
      </TableCell>
      <TableCell className="p-0 md:px-3 md:py-4 xl:px-4">
        <Badge
          variant={
            entry.status === "CONFIRMED"
              ? "positive"
              : entry.status === "WAITLISTED"
                ? "warning"
                : "neutral"
          }
        >
          {t(`termStatus.state.${entry.status}`)}
        </Badge>
      </TableCell>
      <TableCell className="flex items-center justify-between gap-2 p-0 whitespace-normal md:table-cell md:px-3 md:py-4 md:text-right xl:px-4">
        <span className="text-sm font-medium md:hidden">{t("overpayments.remaining")}</span>
        <MoneyAmount
          amountCzk={entry.amountCzk}
          className="text-2xl font-medium md:text-sm md:font-normal"
        />
      </TableCell>
      <TableCell className="p-0 md:px-3 md:py-4 xl:px-4">
        {t("overpayments.symbol", { symbol: entry.variableSymbol })}
      </TableCell>
      <TableCell className="p-0 md:py-2 md:pr-6 md:pl-3 xl:pl-4">
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            asChild
            size="sm"
            variant="outline"
            className="max-md:flex-1"
          >
            <Link
              to={ROUTES.organizer.application}
              params={{ eventId, applicationId: entry.applicationId }}
              search={{ from: "payments" }}
              aria-label={t("overpayments.detailFor", { name })}
            >
              {t("overpayments.detail")}
            </Link>
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="max-md:flex-1"
            onClick={onRefund}
          >
            {t("overpayments.refund")}
          </Button>
        </div>
      </TableCell>
    </TableRow>
  )
}
