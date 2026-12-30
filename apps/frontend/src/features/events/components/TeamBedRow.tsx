import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

import type { AssignmentTeamMember } from "@/features/events/api/room-assignments"
import { RoomDragHandle } from "@/features/events/components/RoomDragHandle"
import { useTeamDrag } from "@/features/events/hooks/useTeamDrag"

export function TeamBedRow({
  member,
  roomId,
  onMove,
  extra,
  rowClass,
}: {
  member: AssignmentTeamMember
  roomId: string
  onMove?: () => void
  extra: ReactNode
  rowClass: string
}) {
  const { t } = useTranslation("events")
  const { setNodeRef, isDragging, handle } = useTeamDrag(member, "bed", roomId, !onMove)
  return (
    <li
      ref={setNodeRef}
      className={cn(rowClass, isDragging && "opacity-40")}
    >
      <span
        aria-hidden
        className="size-3 shrink-0 rounded-full bg-primary print:hidden"
      />
      {onMove && (
        <RoomDragHandle
          {...handle}
          onClick={onMove}
        />
      )}
      <span className="min-w-0 flex-1 break-words">
        {member.name}
        <span className="ml-2 text-muted-foreground print:text-black/70">{member.function}</span>
      </span>
      <Badge
        variant="secondary"
        className="shrink-0 print:border print:border-black print:bg-transparent print:text-black"
      >
        {t("roomAssignments.teamBadge")}
      </Badge>
      {extra}
    </li>
  )
}
