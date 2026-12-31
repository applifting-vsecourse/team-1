import { Fragment, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { EmptyState } from "@/components/molecules/EmptyState"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { Button } from "@/components/ui/button"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { applicationPaymentsLink } from "@/lib/application-detail-link"
import { formatDate } from "@/lib/date"
import { formatCurrencyAmount } from "@/lib/money"

import { unmatchedTransactionsQueryOptions } from "@/features/event-overview/api/bankStatements"
import { MobileTransactionLabel } from "@/features/event-overview/components/UnmatchedTransactions/MobileTransactionLabel"
import { UnmatchedTransactionPanel } from "@/features/event-overview/components/UnmatchedTransactions/UnmatchedTransactionPanel"

// Figma (Design system): Návrh #562 varianta A · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27229-7536 (360 px: 27229-8929)
export function UnmatchedTransactions({ eventId }: { eventId: string }) {
  const { t } = useTranslation("eventOverview")
  const [openId, setOpenId] = useState<string | null>(null)
  const { data, isPending, error, refetch } = useQuery(unmatchedTransactionsQueryOptions(eventId))
  return (
    <div className="flex flex-col gap-4">
      <h3 className="text-xl font-semibold tracking-tight">
        {t("bankStatement.unmatchedList.title")}
      </h3>
      {isPending ? (
        <LoadingState />
      ) : error ? (
        <ErrorState
          title={t("bankStatement.unmatchedList.error")}
          error={error}
          onRetry={() => void refetch()}
        />
      ) : data.transactions.length === 0 ? (
        <EmptyState message={t("bankStatement.unmatchedList.empty")} />
      ) : (
        // Below md the rows stack into cards (no sideways scroll).
        <div className="rounded-lg border border-border-strong bg-card nested:border-border">
          <Table className="md:min-w-190">
            <caption className="sr-only">{t("bankStatement.unmatchedList.list")}</caption>
            <TableHeader className="max-md:sr-only">
              <TableRow>
                <TableHead className="h-12 px-4">{t("bankStatement.unmatchedList.date")}</TableHead>
                <TableHead className="px-4">
                  {t("bankStatement.unmatchedList.variableSymbol")}
                </TableHead>
                <TableHead className="px-4">{t("bankStatement.unmatchedList.amount")}</TableHead>
                <TableHead className="px-4">{t("bankStatement.unmatchedList.payer")}</TableHead>
                <TableHead className="px-4">{t("bankStatement.unmatchedList.reason")}</TableHead>
                <TableHead className="px-4">
                  <span className="sr-only">{t("bankStatement.unmatchedList.application")}</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="max-md:block">
              {data.transactions.map((row) => {
                // Only a payment in whole crowns can be assigned by hand.
                const isAssignable = row.currency === "CZK" && row.amountCents % 100 === 0
                // A re-import can change that under an open panel: it closes and the choice is dropped.
                const isOpen = isAssignable && openId === row.id
                return (
                  <Fragment key={row.id}>
                    <TableRow
                      className={
                        isOpen
                          ? "bg-accent hover:bg-accent max-md:flex max-md:flex-col"
                          : "max-md:flex max-md:flex-col"
                      }
                    >
                      <TableCell className="px-4 py-4">
                        <MobileTransactionLabel>
                          {t("bankStatement.unmatchedList.date")}
                        </MobileTransactionLabel>
                        {formatDate(row.bookedOn)}
                      </TableCell>
                      <TableCell className="px-4 py-4">
                        <MobileTransactionLabel>
                          {t("bankStatement.unmatchedList.variableSymbol")}
                        </MobileTransactionLabel>
                        {row.variableSymbol ?? "–"}
                      </TableCell>
                      <TableCell className="px-4 py-4">
                        <MobileTransactionLabel>
                          {t("bankStatement.unmatchedList.amount")}
                        </MobileTransactionLabel>
                        {/* Cents stay visible: a statement amount is not rounded to whole crowns. */}
                        <span className="whitespace-nowrap tabular-nums">
                          {formatCurrencyAmount(row.amountCents / 100, row.currency)}
                        </span>
                      </TableCell>
                      <TableCell className="px-4 py-4 whitespace-normal">
                        <MobileTransactionLabel>
                          {t("bankStatement.unmatchedList.payer")}
                        </MobileTransactionLabel>
                        {row.counterpartyName}
                        {row.message ? (
                          <span className="block text-muted-foreground">{row.message}</span>
                        ) : null}
                        {!row.counterpartyName && !row.message ? (
                          <span className="md:hidden">–</span>
                        ) : null}
                      </TableCell>
                      <TableCell className="px-4 py-4 whitespace-normal">
                        <MobileTransactionLabel>
                          {t("bankStatement.unmatchedList.reason")}
                        </MobileTransactionLabel>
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
                            onClick={() => setOpenId(row.id)}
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
                            onClose={() =>
                              setOpenId((current) => (current === row.id ? null : current))
                            }
                          />
                        </TableCell>
                      </TableRow>
                    ) : null}
                  </Fragment>
                )
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}
