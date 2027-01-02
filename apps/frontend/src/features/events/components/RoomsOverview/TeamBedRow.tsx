import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

import type { AssignmentTeamMember } from "@/features/events/api/room-assignments"
import { RoomDragHandle } from "@/features/events/components/RoomDragHandle"
import { TeamBedMenu, type TeamBedActions } from "@/features/events/components/TeamBedMenu"
import { useTeamDrag } from "@/features/events/hooks/useTeamDrag"

export function TeamBedRow({
  member,
  roomId,
  actions,
  extra,
  rowClass,
}: {
  member: AssignmentTeamMember
  roomId: string
  actions?: TeamBedActions
  extra: ReactNode
  rowClass: string
}) {
  const { t } = useTranslation("events")
  const { setNodeRef, isDragging, handle } = useTeamDrag(member, "bed", roomId, !actions)
  return (
    <li
      ref={setNodeRef}
      className={cn(rowClass, "max-md:gap-2 max-md:px-2", isDragging && "opacity-40")}
    >
      <span
        aria-hidden
        className="size-3 shrink-0 rounded-full bg-primary print:hidden"
      />
      {actions && (
        <RoomDragHandle
          {...handle}
          onClick={actions.onMove}
        />
      )}
      <div className="min-w-0 flex-1 break-words md:contents print:contents">
        <span className="min-w-0 flex-1">
          {member.name}
          <span className="block text-muted-foreground md:ml-2 md:inline print:ml-2 print:inline print:text-black/70">
            {member.function}
          </span>
        </span>
        <Badge
          variant="secondary"
          className="mt-1 shrink-0 md:mt-0 print:mt-0 print:border print:border-black print:bg-transparent print:text-black"
        >
          {t("roomAssignments.teamBadge")}
        </Badge>
      </div>
      {actions && (
        <TeamBedMenu
          name={member.name}
          {...actions}
        />
      )}
      {extra}
    </li>
  )
}
