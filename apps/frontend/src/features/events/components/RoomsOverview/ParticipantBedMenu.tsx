import { MoreHorizontal } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

import type { AssignmentParticipant } from "@/features/events/api/room-assignments"
import { participantName } from "@/features/events/lib/room-assignment-labels"

import type { RoomControls } from "./types"

// Figma (Design system v2): Pokoje · nabídka účastníka v pokoji · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27273-5152 (360 px: 27273-5584)
export function ParticipantBedMenu({
  participant,
  controls,
}: {
  participant: AssignmentParticipant
  controls: RoomControls
}) {
  const { t } = useTranslation("events")
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          className="shrink-0 print:hidden"
          aria-label={t("roomAssignments.participantMenu", {
            name: participantName(participant),
          })}
        >
          <MoreHorizontal aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        collisionPadding={12}
        className="w-64 max-w-(--radix-dropdown-menu-content-available-width)"
      >
        <DropdownMenuLabel className="px-3 py-2 text-xs font-normal text-muted-foreground">
          <span className="line-clamp-2 wrap-anywhere">{participantName(participant)}</span>
        </DropdownMenuLabel>
        <DropdownMenuItem
          className="min-h-control px-3 whitespace-normal"
          onSelect={() => controls.onMove(participant)}
        >
          {t("roomAssignments.move")}
        </DropdownMenuItem>
        <DropdownMenuItem
          className="min-h-control px-3 whitespace-normal"
          onSelect={() => controls.onToggleLock(participant)}
        >
          {t(participant.isLocked ? "roomAssignmentLock.unlock" : "roomAssignmentLock.lock")}
        </DropdownMenuItem>
        <DropdownMenuItem
          variant="destructive"
          className="min-h-control px-3 whitespace-normal"
          onSelect={() => controls.onRemove(participant)}
        >
          {t("roomAssignments.remove")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
