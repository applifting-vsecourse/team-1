import { useTranslation } from "react-i18next"

import { Checkbox } from "@/components/ui/checkbox"

import type { ListedApplication } from "@/features/event-overview/api/applications"

export function ApplicationSelectRow({
  row,
  selectedIds,
  onChange,
}: {
  row: ListedApplication
  selectedIds: ReadonlySet<string>
  onChange: (ids: ReadonlySet<string>) => void
}) {
  const { t } = useTranslation("eventOverview")
  return (
    <Checkbox
      className="relative size-6 after:absolute after:-inset-2.5 md:after:hidden"
      checked={selectedIds.has(row.id)}
      aria-label={t("bulk.selectRow", { name: `${row.firstName} ${row.lastName}` })}
      onCheckedChange={(checked) => {
        const next = new Set(selectedIds)
        if (checked === true) next.add(row.id)
        else next.delete(row.id)
        onChange(next)
      }}
    />
  )
}
