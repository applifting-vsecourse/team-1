import { useState } from "react"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { Pagination } from "@/components/molecules/Pagination"
import { Card } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatDateTime } from "@/lib/date"
import { termTitle } from "@/lib/term-label"

import {
  HEALTH_ACCESS_PAGE_SIZE,
  healthAccessLogQueryOptions,
  type HealthAccessEntry,
} from "@/features/event-overview/api/healthAccessLog"

/**
 * Who viewed, printed, exported, entered or changed the health and meal restrictions of one application,
 * newest first. The record says what was done, never the data. A table from `md`, stacked rows below.
 */
// Figma (Design system v2): Přístupy ke zdravotním údajům · seznam · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28460-65850 (360 px: node-id=28460-66522; empty: node-id=28461-65581, 360 px: node-id=28461-65839)
export function HealthAccessLog({ applicationId }: { applicationId: string }) {
  const { t } = useTranslation("eventOverview")
  const [{ page, upTo }, setView] = useState<{ page: number; upTo?: string }>({ page: 0 })
  const { data, isPending, isPlaceholderData, error, refetch } = useQuery({
    ...healthAccessLogQueryOptions(applicationId, page, upTo),
    placeholderData: keepPreviousData,
  })
  if (isPending) return <LoadingState />
  if (error) {
    return (
      <ErrorState
        title={t("healthAccess.errorTitle")}
        error={error}
        onRetry={() => void refetch()}
      />
    )
  }
  if (data.total === 0) {
    return (
      <Card className="p-4">
        <p className="text-sm text-muted-foreground">{t("healthAccess.empty")}</p>
      </Card>
    )
  }

  const describe = (entry: HealthAccessEntry): string =>
    t("healthAccess.entry", {
      kind: t(`healthAccess.kind.${entry.kind}`),
      subject:
        entry.subject === "KITCHEN_SUMMARY"
          ? entry.term
            ? t("healthAccess.subject.KITCHEN_SUMMARY_TERM", { term: termTitle(entry.term) })
            : t("healthAccess.subject.KITCHEN_SUMMARY")
          : t(`healthAccess.subject.${entry.subject}`),
    })

  const who = (entry: HealthAccessEntry): string =>
    t("history.entry", { date: formatDateTime(entry.at), who: entry.author })
  const pageCount = Math.ceil(data.total / HEALTH_ACCESS_PAGE_SIZE)

  return (
    <Card className="gap-0 overflow-hidden p-0">
      {/* The previous rows stay in the query only to keep the pagination; never show them as the new page. */}
      {isPlaceholderData ? (
        <LoadingState />
      ) : (
        <>
          <div className="max-md:hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-48 px-4">{t("healthAccess.column.when")}</TableHead>
                  <TableHead className="px-4">{t("healthAccess.column.what")}</TableHead>
                  <TableHead className="w-60 px-4">{t("healthAccess.column.who")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.map((entry) => (
                  <TableRow key={entry.id}>
                    <TableCell className="h-14 px-4">{formatDateTime(entry.at)}</TableCell>
                    <TableCell className="px-4 whitespace-normal">{describe(entry)}</TableCell>
                    <TableCell className="px-4 whitespace-normal">{entry.author}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <ul className="divide-y divide-border md:hidden">
            {data.items.map((entry) => (
              <li
                key={entry.id}
                className="flex flex-col gap-0.5 px-4 py-3 text-sm wrap-anywhere"
              >
                <p className="font-semibold">{describe(entry)}</p>
                <p className="text-muted-foreground">{who(entry)}</p>
              </li>
            ))}
          </ul>
        </>
      )}
      {pageCount > 1 ? (
        <div className="border-t border-border p-4">
          <Pagination
            page={page}
            pageCount={pageCount}
            pageSize={HEALTH_ACCESS_PAGE_SIZE}
            total={data.total}
            onPageChange={(next) =>
              // The first page is always the newest; leaving it pins the others to what it showed.
              setView({
                page: next,
                upTo: next === 0 ? undefined : page === 0 ? data.items[0]?.id : upTo,
              })
            }
          />
        </div>
      ) : null}
    </Card>
  )
}
