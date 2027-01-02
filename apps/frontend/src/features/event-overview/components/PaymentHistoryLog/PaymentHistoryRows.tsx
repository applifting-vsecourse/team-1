import type { ComponentProps } from "react"
import { useTranslation } from "react-i18next"

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatDateTime } from "@/lib/date"
import { termLine } from "@/lib/term-label"
import { cn } from "@/lib/utils"

import type { PaymentLine } from "@/features/event-overview/components/PaymentHistoryLog/lib/payment-lines"
import { PaymentLineActions } from "@/features/event-overview/components/PaymentHistoryLog/PaymentLineActions"
import { PaymentLineTitle } from "@/features/event-overview/components/PaymentHistoryLog/PaymentLineTitle"

export function PaymentHistoryRows({
  lines,
  onAction,
}: {
  lines: PaymentLine[]
  onAction: ComponentProps<typeof PaymentLineActions>["onAction"]
}) {
  const { t } = useTranslation("eventOverview")
  const mutedIfCancelled = ({ payment }: PaymentLine) =>
    cn(payment.cancelledAt && "text-muted-foreground")

  return (
    <>
      <div className="max-md:hidden">
        <Table aria-label={t("payment.history")}>
          <TableHeader>
            <TableRow>
              <TableHead className="w-48 px-4">{t("healthAccess.column.when")}</TableHead>
              <TableHead className="px-4">{t("healthAccess.column.what")}</TableHead>
              <TableHead className="px-4">{t("payment.termLabel")}</TableHead>
              <TableHead className="w-60 px-4">{t("healthAccess.column.who")}</TableHead>
              <TableHead className="w-16 px-4">
                <span className="sr-only">{t("applications.actions")}</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {lines.map((line) => (
              <TableRow
                key={line.id}
                className={mutedIfCancelled(line)}
              >
                <TableCell className="h-14 px-4">
                  {formatDateTime(line.payment.createdAt)}
                </TableCell>
                <TableCell className="px-4 whitespace-normal">
                  <PaymentLineTitle line={line} />
                </TableCell>
                <TableCell className="px-4 wrap-anywhere whitespace-normal">
                  {line.term ? termLine(line.term) : null}
                </TableCell>
                <TableCell className="px-4 wrap-anywhere whitespace-normal">
                  {line.payment.recordedByName}
                </TableCell>
                <TableCell className="px-4 text-right">
                  <PaymentLineActions
                    line={line}
                    onAction={onAction}
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <ul
        aria-label={t("payment.history")}
        className="divide-y divide-border md:hidden"
      >
        {lines.map((line) => (
          <li
            key={line.id}
            className={cn(
              "flex items-center justify-between gap-3 px-4 py-3 text-sm",
              mutedIfCancelled(line),
            )}
          >
            <div className="flex min-w-0 flex-col gap-0.5 wrap-anywhere">
              <p className="font-semibold">
                <PaymentLineTitle line={line} />
              </p>
              {line.term ? <p className="text-muted-foreground">{termLine(line.term)}</p> : null}
              <p className="text-muted-foreground">
                {t("history.entry", {
                  date: formatDateTime(line.payment.createdAt),
                  who: line.payment.recordedByName,
                })}
              </p>
            </div>
            <PaymentLineActions
              line={line}
              onAction={onAction}
            />
          </li>
        ))}
      </ul>
    </>
  )
}
