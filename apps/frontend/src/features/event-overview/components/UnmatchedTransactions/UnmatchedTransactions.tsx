import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { EmptyState } from "@/components/molecules/EmptyState"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table"

import type { OnAssigned } from "@/features/event-overview/api/bankStatements"
import { unmatchedTransactionsQueryOptions } from "@/features/event-overview/api/bankStatements"
import { UnmatchedTransactionRow } from "@/features/event-overview/components/UnmatchedTransactions/UnmatchedTransactionRow"

// Figma (Design system): Návrh #562 varianta A · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27229-7536 (360 px: 27229-8929)
export function UnmatchedTransactions({
  eventId,
  onAssigned,
}: {
  eventId: string
  onAssigned?: OnAssigned
}) {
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
              {data.transactions.map((row) => (
                <UnmatchedTransactionRow
                  key={row.id}
                  onAssigned={onAssigned}
                  eventId={eventId}
                  row={row}
                  isSelected={openId === row.id}
                  onOpen={() => setOpenId(row.id)}
                  onClose={() => setOpenId((current) => (current === row.id ? null : current))}
                />
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}
