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
import { cn } from "@/lib/utils"

type RecordRow = {
  id: string
  at: string
  what: string
  /** Null when it is not known. */
  who: string | null
}

/** Records as when, what and who: a table, on a phone a list. */
export function RecordRows({
  rows,
  layout = "page",
}: {
  rows: RecordRow[]
  /** A dialog has no room for the table: it always shows the list of the phone. */
  layout?: "page" | "dialog"
}) {
  const { t } = useTranslation("eventOverview")
  const isDialog = layout === "dialog"
  const whenAndWho = ({ at, who }: RecordRow): string =>
    who === null ? formatDateTime(at) : t("history.entry", { date: formatDateTime(at), who })

  return (
    <>
      {isDialog ? null : (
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
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="h-14 px-4">{formatDateTime(row.at)}</TableCell>
                  <TableCell className="px-4 wrap-anywhere whitespace-normal">{row.what}</TableCell>
                  <TableCell className="px-4 wrap-anywhere whitespace-normal">
                    {row.who ?? t("history.emptyValue")}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
      <ul className={isDialog ? "flex flex-col gap-4" : "divide-y divide-border md:hidden"}>
        {rows.map((row) => (
          <li
            key={row.id}
            className={cn("flex flex-col gap-0.5 text-sm wrap-anywhere", !isDialog && "px-4 py-3")}
          >
            <p className={isDialog ? undefined : "font-semibold"}>{row.what}</p>
            <p className={cn("text-muted-foreground", isDialog && "text-xs")}>{whenAndWho(row)}</p>
          </li>
        ))}
      </ul>
    </>
  )
}
