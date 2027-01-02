import { useTranslation } from "react-i18next"

import { termTitle } from "@/lib/term-label"

import type { HealthAccessEntry } from "@/features/event-overview/api/healthAccessLog"
import { RecordRows } from "@/features/event-overview/components/RecordRows"

export function HealthAccessRows({
  items,
  layout,
}: {
  items: HealthAccessEntry[]
  layout?: "page" | "dialog"
}) {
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

  return (
    <RecordRows
      rows={items.map((entry) => ({
        id: entry.id,
        at: entry.at,
        what: describe(entry),
        who: entry.author,
      }))}
      layout={layout}
    />
  )
}
