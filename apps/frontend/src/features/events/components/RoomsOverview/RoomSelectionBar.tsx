import type { Ref } from "react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

// Figma (Design system v2): výběr na stránce · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28404-68830 (360 px: 28404-76263)
// Výběr přes stránky (desktop 28404:77563, 360 px 28404:78239), všechny prázdné pokoje (desktop 28404:78843, 360 px 28404:79557)

export function RoomSelectionBar({
  count,
  emptyCount,
  otherPageCount,
  deleteTrigger,
  onSelectAll,
  onClear,
  onDelete,
}: {
  count: number
  emptyCount: number
  otherPageCount: number
  deleteTrigger: Ref<HTMLButtonElement>
  onSelectAll: () => void
  onClear: () => void
  onDelete: () => void
}) {
  const { t } = useTranslation("events")
  const isAll = count === emptyCount
  return (
    <div className="sticky bottom-0 z-20 order-last -mx-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-1 border-t border-border-strong bg-card px-4 py-2 md:static md:order-none md:mx-0 md:flex md:flex-wrap md:gap-2 md:rounded-lg md:border md:border-border md:py-3 print:hidden">
      <p
        role="status"
        aria-atomic="true"
        className="text-sm text-muted-foreground md:mr-auto"
      >
        {t("rooms.bulkRemove.selected", { count })}
        {isAll
          ? ` · ${t("rooms.bulkRemove.allSelected")}`
          : otherPageCount > 0
            ? ` · ${t("rooms.bulkRemove.otherPages", { count: otherPageCount })}`
            : null}
      </p>
      {!isAll ? (
        <Button
          size="lg"
          variant="ghost"
          className="hidden md:inline-flex"
          onClick={onSelectAll}
        >
          {t("rooms.bulkRemove.selectAll", { count: emptyCount })}
        </Button>
      ) : null}
      <Button
        size="lg"
        variant="ghost"
        className="max-md:px-2"
        onClick={onClear}
      >
        {t("rooms.bulkRemove.clear")}
      </Button>
      <Button
        ref={deleteTrigger}
        size="lg"
        variant="destructive"
        className="col-span-2"
        onClick={onDelete}
      >
        {t("rooms.bulkRemove.deleteSelection", { count })}
      </Button>
    </div>
  )
}
