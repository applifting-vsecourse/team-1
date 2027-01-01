import { useTranslation } from "react-i18next"

import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"

import type { ApplicationSelection } from "@/features/event-overview/hooks/useApplicationSelection"

export function ApplicationsSelectAll({
  count,
  selection,
}: {
  count: number
  selection: ApplicationSelection
}) {
  const { t } = useTranslation("eventOverview")
  const { isAllSelected, selected, toggleAll } = selection
  return (
    <div className="flex items-center gap-3">
      <Checkbox
        id="applications-select-all"
        className="size-6"
        checked={isAllSelected || (selected.length > 0 && "indeterminate")}
        onCheckedChange={(checked) => toggleAll(checked === true)}
      />
      <Label
        htmlFor="applications-select-all"
        className="text-base font-normal"
      >
        {t("bulk.selectAll", { count: count })}
      </Label>
    </div>
  )
}
