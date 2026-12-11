import { useSyncExternalStore } from "react"
import { ChevronsDownUp, ChevronsUpDown, Plus } from "lucide-react"
import { useTranslation } from "react-i18next"

import { SectionActions, sectionMenuItemClassName } from "@/components/molecules/SectionActions"
import { Button } from "@/components/ui/button"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"

const menuClassName = cn(sectionMenuItemClassName, "text-sm")
const mobileToolbar = () => window.matchMedia?.("(width < 64rem)")
const isMobileToolbar = () => mobileToolbar()?.matches ?? false

function subscribeToMobileToolbar(onChange: () => void) {
  const media = mobileToolbar()
  media?.addEventListener("change", onChange)
  return () => media?.removeEventListener("change", onChange)
}

export type RoomsToolbarActionsProps = {
  isPrintDisabled: boolean
  isAnyBedListOpen: boolean
  onToggleBeds?: () => void
  onAddRoom?: () => void
  onCopyRooms?: () => void
  onBulkRooms: () => void
}

export function RoomsToolbarActions({
  isPrintDisabled,
  isAnyBedListOpen,
  onToggleBeds,
  onAddRoom,
  onCopyRooms,
  onBulkRooms,
}: RoomsToolbarActionsProps) {
  const { t } = useTranslation("events")
  const hasMobileToolbar = useSyncExternalStore(subscribeToMobileToolbar, isMobileToolbar)
  const toggleLabel = t(isAnyBedListOpen ? "roomOverview.collapseAll" : "roomOverview.expandAll")
  const print = () => window.print()
  return (
    <SectionActions
      hasDesktopMenu={onAddRoom !== undefined}
      primary={
        onAddRoom ? (
          <Button
            size="lg"
            onClick={onAddRoom}
          >
            <Plus
              aria-hidden
              className="max-lg:hidden"
            />
            {t("rooms.add")}
          </Button>
        ) : undefined
      }
      menu={
        onAddRoom ? (
          <>
            {onToggleBeds && hasMobileToolbar ? (
              <DropdownMenuItem
                className={menuClassName}
                onSelect={onToggleBeds}
              >
                {toggleLabel}
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuItem
              className={menuClassName}
              disabled={isPrintDisabled}
              onSelect={print}
            >
              {t("roomOverview.print")}
            </DropdownMenuItem>
            {onCopyRooms ? (
              <DropdownMenuItem
                className={menuClassName}
                onSelect={onCopyRooms}
              >
                {t("rooms.copy.open")}
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuItem
              className={menuClassName}
              onSelect={onBulkRooms}
            >
              {t("rooms.bulk.open")}
            </DropdownMenuItem>
          </>
        ) : undefined
      }
      secondary={
        onToggleBeds || !onAddRoom ? (
          <>
            {onToggleBeds ? (
              <Button
                variant="outline"
                size="lg"
                aria-expanded={isAnyBedListOpen}
                onClick={onToggleBeds}
              >
                {isAnyBedListOpen ? <ChevronsDownUp aria-hidden /> : <ChevronsUpDown aria-hidden />}
                {toggleLabel}
              </Button>
            ) : null}
            {onAddRoom ? null : (
              <Button
                variant="outline"
                size="lg"
                disabled={isPrintDisabled}
                onClick={print}
              >
                {t("roomOverview.print")}
              </Button>
            )}
          </>
        ) : undefined
      }
    />
  )
}
