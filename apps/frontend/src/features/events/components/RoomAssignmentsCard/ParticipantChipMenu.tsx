import { Ellipsis } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"

import type { AssignmentRoom } from "@/features/events/api/room-assignments"
import { NightlyRoomIcon } from "@/features/events/components/NightlyRoomIcon"
import { useAssignmentLabels } from "@/features/events/hooks/useAssignmentLabels"

export function ParticipantChipMenu({
  name,
  room,
  isBlock,
  isLocked,
  onMove,
  onToggleLock,
  onRemove,
}: {
  name: string
  room: AssignmentRoom
  isBlock: boolean
  isLocked?: boolean
  onMove: () => void
  onToggleLock: () => void
  onRemove: () => void
}) {
  const { t } = useTranslation("events")
  const { roomTitle } = useAssignmentLabels()
  const Root = isBlock ? Sheet : DropdownMenu
  const Trigger = isBlock ? SheetTrigger : DropdownMenuTrigger
  const lockLabel = t(isLocked ? "roomAssignmentLock.unlock" : "roomAssignmentLock.lock")
  return (
    <Root>
      <Trigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={t("roomAssignments.participantMenu", { name })}
          className="shrink-0"
          onPointerDown={(event) => event.stopPropagation()}
          onKeyDown={(event) => event.stopPropagation()}
        >
          <Ellipsis aria-hidden />
        </Button>
      </Trigger>
      {isBlock ? (
        <SheetContent
          side="bottom"
          showCloseButton={false}
          className="gap-0 rounded-t-xl bg-card p-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
        >
          <SheetTitle className="text-sm font-medium">{name}</SheetTitle>
          <SheetDescription className="mt-1 mb-2 flex items-center gap-2">
            {roomTitle({ ...room, gender: null })}
            {room.gender && <NightlyRoomIcon gender={room.gender} />}
          </SheetDescription>
          <div className="divide-y divide-border border-t border-border">
            <SheetClose asChild>
              <Button
                variant="ghost"
                className="min-h-14 w-full justify-start rounded-none px-0 text-base font-normal"
                onClick={onMove}
              >
                {t("roomAssignments.move")}
              </Button>
            </SheetClose>
            <SheetClose asChild>
              <Button
                variant="ghost"
                className="min-h-14 w-full justify-start rounded-none px-0 text-base font-normal"
                onClick={onToggleLock}
              >
                {lockLabel}
              </Button>
            </SheetClose>
            <SheetClose asChild>
              <Button
                variant="ghost"
                className="min-h-14 w-full justify-start rounded-none px-0 text-base font-normal"
                onClick={onRemove}
              >
                {t("roomAssignments.remove")}
              </Button>
            </SheetClose>
          </div>
        </SheetContent>
      ) : (
        <DropdownMenuContent align="start">
          <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
            {name}
          </DropdownMenuLabel>
          <DropdownMenuItem onSelect={onMove}>{t("roomAssignments.move")}</DropdownMenuItem>
          <DropdownMenuItem onSelect={onToggleLock}>{lockLabel}</DropdownMenuItem>
          <DropdownMenuItem onSelect={onRemove}>{t("roomAssignments.remove")}</DropdownMenuItem>
        </DropdownMenuContent>
      )}
    </Root>
  )
}
