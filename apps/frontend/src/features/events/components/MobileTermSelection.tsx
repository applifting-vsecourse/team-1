import { useId } from "react"
import { useTranslation } from "react-i18next"

import { Checkbox } from "@/components/ui/checkbox"

// Figma (Design system v2): Termíny · výběr termínů, 3 vybrané (360 px) · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28351-291438
export function MobileTermSelection({
  total,
  selectedCount,
  selectionState,
  canSelect,
  onSelectAll,
}: {
  total: number
  selectedCount: number
  selectionState: boolean | "indeterminate"
  canSelect: boolean
  onSelectAll: (checked: boolean | "indeterminate") => void
}) {
  const { t } = useTranslation("events")
  const selectAllId = useId()

  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm text-muted-foreground">{t("terms.batch.total", { count: total })}</p>
      <label
        htmlFor={selectAllId}
        className="flex min-h-control items-center gap-3 text-sm"
      >
        <Checkbox
          id={selectAllId}
          checked={selectionState}
          disabled={!canSelect}
          onCheckedChange={onSelectAll}
        />
        {t("terms.batch.selectAll")}
      </label>
      <p
        role="status"
        className="text-sm"
      >
        {t("terms.batch.selected", { count: selectedCount })}
      </p>
    </div>
  )
}
