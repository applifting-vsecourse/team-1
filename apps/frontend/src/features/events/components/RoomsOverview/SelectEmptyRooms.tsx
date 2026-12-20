import { useId } from "react"
import { useTranslation } from "react-i18next"

import { Checkbox } from "@/components/ui/checkbox"
import { cn } from "@/lib/utils"

export function SelectEmptyRooms({
  count,
  selectedCount,
  isPage,
  onChange,
}: {
  count: number
  selectedCount: number
  isPage?: boolean
  onChange: (isChecked: boolean) => void
}) {
  const { t } = useTranslation("events")
  const id = useId()
  const label = t(isPage ? "rooms.bulkRemove.selectPage" : "rooms.bulkRemove.selectAll", { count })
  return (
    <label
      htmlFor={id}
      className={cn(
        "items-center gap-3 print:hidden",
        isPage
          ? "hidden md:flex"
          : "flex min-h-control border-t border-border px-4 text-sm md:hidden",
      )}
    >
      <Checkbox
        id={id}
        disabled={count === 0}
        checked={
          count > 0 && selectedCount === count ? true : selectedCount > 0 ? "indeterminate" : false
        }
        onCheckedChange={(checked) => onChange(checked === true)}
      />
      <span className={isPage ? "sr-only" : undefined}>{label}</span>
    </label>
  )
}
