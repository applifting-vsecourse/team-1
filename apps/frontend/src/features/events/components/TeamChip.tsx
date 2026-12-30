import { Ellipsis } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"

import type { AssignmentTeamMember } from "@/features/events/api/room-assignments"
import { assignmentChipClass } from "@/features/events/components/room-assignment-labels"
import { RoomDragHandle } from "@/features/events/components/RoomDragHandle"
import { useTeamDrag } from "@/features/events/hooks/useTeamDrag"

/** A member of the organizing team in a room: no application to open, a neutral "Team" badge. */
// Figma (Design system v2): Rozřazování · Tým · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28320-10571 (360 px: 28320-11497)
export function TeamChip({
  member,
  scope,
  actions,
}: {
  member: AssignmentTeamMember
  scope: "row" | "card"
  actions?: { roomId: string; onMove: () => void; onRemove: () => void }
}) {
  const { t } = useTranslation("events")
  const { setNodeRef, isDragging, handle } = useTeamDrag(
    member,
    scope,
    actions?.roomId ?? null,
    !actions,
  )
  return (
    <div
      ref={setNodeRef}
      className={cn(
        assignmentChipClass,
        isDragging && "opacity-40",
        scope === "card" && "min-h-control w-full justify-start",
      )}
    >
      {actions && (
        <RoomDragHandle
          {...handle}
          onClick={actions.onMove}
        />
      )}
      <span className="min-w-0 wrap-anywhere">{member.name}</span>
      <span className="text-muted-foreground">{member.function}</span>
      <Badge variant="secondary">{t("roomAssignments.teamBadge")}</Badge>
      {actions ? (
        <span className="ml-auto">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label={t("roomAssignments.teamMenu", { name: member.name })}
                className="shrink-0"
              >
                <Ellipsis aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={actions.onMove}>
                {t("roomAssignments.move")}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={actions.onRemove}>
                {t("roomAssignments.teamRemove")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </span>
      ) : null}
    </div>
  )
}
