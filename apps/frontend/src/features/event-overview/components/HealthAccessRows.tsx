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
import { termTitle } from "@/lib/term-label"

import type { HealthAccessEntry } from "@/features/event-overview/api/healthAccessLog"

/** One page of access records: a table from `md`, stacked rows below. */
export function HealthAccessRows({ items }: { items: HealthAccessEntry[] }) {
  const { t } = useTranslation("eventOverview")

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
  return (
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
            {items.map((entry) => (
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
        {items.map((entry) => (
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
  )
}
