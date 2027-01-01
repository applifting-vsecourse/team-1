import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

import type { AssignmentTeamMember } from "@/features/events/api/room-assignments"
import { assignmentChipClass } from "@/features/events/components/room-assignment-labels"
import { RoomDragHandle } from "@/features/events/components/RoomDragHandle"
import { TeamBedMenu, type TeamBedActions } from "@/features/events/components/TeamBedMenu"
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
  actions?: TeamBedActions & { roomId: string }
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
      <div className="min-w-0 flex-1 max-md:wrap-anywhere md:contents print:contents">
        <span className="min-w-0 wrap-anywhere">{member.name}</span>
        <span className="block text-muted-foreground md:inline print:inline">
          {member.function}
        </span>
        <Badge
          variant="secondary"
          className="mt-1 md:mt-0 print:mt-0"
        >
          {t("roomAssignments.teamBadge")}
        </Badge>
      </div>
      {actions ? (
        <span className="ml-auto">
          <TeamBedMenu
            name={member.name}
            {...actions}
          />
        </span>
      ) : null}
    </div>
  )
}
