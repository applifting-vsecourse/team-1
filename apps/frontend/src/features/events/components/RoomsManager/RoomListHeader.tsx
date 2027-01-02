import { useRef } from "react"
import { Link } from "@tanstack/react-router"
import { ChevronsDownUp, ChevronsUpDown, Ellipsis, Plus } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { sectionMenuItemClassName } from "@/components/molecules/SectionActions"
import { Button } from "@/components/ui/button"
import { CardHeader, CardTitle } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

import type { RoomMode } from "@/features/events/api/rooms"

// Figma (Design system v2): Rozřazování · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28222-12992 (360 px: 28222-13324)
// Figma (Design system v2): Pokoje · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28222-26803 (360 px: 28222-27003)
// Figma (Design system v2): Pokoje · otevřená nabídka · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28339-250869 (360 px: 28339-251077)
// Figma (Design system v2): Rozřazování · otevřená nabídka na 360 px · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28352-32277
export function RoomListHeader({
  eventId,
  roomMode,
  isReadOnly = false,
  isAnyBedListOpen,
  canCopy,
  onToggleBeds,
  onAddRoom,
  onCopyRooms,
  onChangeMode,
}: {
  eventId: string
  roomMode: RoomMode
  isReadOnly?: boolean
  isAnyBedListOpen: boolean
  canCopy: boolean
  onToggleBeds?: () => void
  onAddRoom: (trigger: HTMLButtonElement) => void
  onCopyRooms: (trigger: HTMLButtonElement | null) => void
  onChangeMode: (trigger: HTMLButtonElement | null) => void
}) {
  const { t } = useTranslation(["events", "common"])
  const menuTrigger = useRef<HTMLButtonElement>(null)
  const toggleLabel = t(isAnyBedListOpen ? "roomOverview.collapseAll" : "roomOverview.expandAll")

  return (
    <CardHeader className="flex flex-col items-stretch gap-3 p-4 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between print:hidden">
      <CardTitle>
        <h3>{t("roomAssignments.cardTitle")}</h3>
      </CardTitle>
      <div className="flex items-center gap-3">
        {onToggleBeds ? (
          <Button
            variant="outline"
            size="lg"
            className={isReadOnly ? undefined : "max-lg:hidden"}
            aria-expanded={isAnyBedListOpen}
            onClick={onToggleBeds}
          >
            {isAnyBedListOpen ? <ChevronsDownUp aria-hidden /> : <ChevronsUpDown aria-hidden />}
            {toggleLabel}
          </Button>
        ) : null}
        {isReadOnly ? null : (
          <>
            <Button
              className="relative max-lg:flex-1"
              size="lg"
              onClick={(event) => onAddRoom(event.currentTarget)}
            >
              <Plus
                aria-hidden
                className="max-lg:absolute max-lg:left-4"
              />
              {t("rooms.add")}
            </Button>
            <DropdownMenu modal={false}>
              <DropdownMenuTrigger asChild>
                <Button
                  ref={menuTrigger}
                  variant="secondary"
                  size="icon-lg"
                  aria-label={t("sectionActions.more", { ns: "common" })}
                >
                  <Ellipsis aria-hidden />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                collisionPadding={16}
                className="w-72 max-w-(--radix-dropdown-menu-content-available-width)"
              >
                {onToggleBeds ? (
                  <DropdownMenuItem
                    className={sectionMenuItemClassName + " lg:hidden"}
                    onSelect={onToggleBeds}
                  >
                    {toggleLabel}
                  </DropdownMenuItem>
                ) : null}
                {canCopy ? (
                  <DropdownMenuItem
                    className={sectionMenuItemClassName}
                    onSelect={() => onCopyRooms(menuTrigger.current)}
                  >
                    {t("rooms.copy.open")}
                  </DropdownMenuItem>
                ) : null}
                <DropdownMenuItem
                  className={sectionMenuItemClassName}
                  onSelect={() => onChangeMode(menuTrigger.current)}
                >
                  {t("rooms.mode")}
                  <span className="ml-auto text-sm text-muted-foreground">
                    {t(
                      roomMode === "GENDERED" ? "rooms.modeGenderedShort" : "rooms.modeSharedShort",
                    )}
                  </span>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  asChild
                  className={sectionMenuItemClassName}
                >
                  <Link
                    to={ROUTES.organizer.eventTerms}
                    params={{ eventId }}
                  >
                    {t("rooms.showTerms")}
                  </Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        )}
      </div>
    </CardHeader>
  )
}
