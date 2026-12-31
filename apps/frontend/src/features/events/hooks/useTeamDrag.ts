import { useDraggable } from "@dnd-kit/core"

import type { AssignmentTeamMember } from "@/features/events/api/room-assignments"
import type { DragData } from "@/features/events/components/AssignmentParts"

export function useTeamDrag(
  member: AssignmentTeamMember,
  scope: "row" | "card" | "unassigned" | "bed",
  fromRoomId: string | null,
  isDisabled: boolean,
) {
  const data: DragData = { member, name: member.name, fromRoomId }
  const { setNodeRef, isDragging, attributes, listeners, setActivatorNodeRef } = useDraggable({
    id: `team:${scope}:${member.teamMemberTermId}`,
    data,
    disabled: isDisabled,
  })
  return {
    setNodeRef,
    isDragging,
    handle: { attributes, listeners, setActivatorNodeRef, name: member.name, isTeam: true },
  }
}
