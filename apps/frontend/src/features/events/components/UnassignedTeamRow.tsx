import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

import type { AssignmentTeamMember } from "@/features/events/api/room-assignments"
import { useAssignmentLabels } from "@/features/events/components/room-assignment-labels"
import { RoomDragHandle } from "@/features/events/components/RoomDragHandle"
import { useTeamDrag } from "@/features/events/hooks/useTeamDrag"

// Figma (Design system v2): Rozřazování · Tým · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28320-10571 (360 px: 28320-11497)
export function UnassignedTeamRow({
  member,
  isDisabled,
  onAssign,
}: {
  member: AssignmentTeamMember
  isDisabled: boolean
  onAssign: () => void
}) {
  const { t } = useTranslation("events")
  const { genderLabel } = useAssignmentLabels()
  const { setNodeRef, isDragging, handle } = useTeamDrag(member, "unassigned", null, isDisabled)
  return (
    <li
      ref={setNodeRef}
      className={cn(
        "flex items-center gap-3 border-t border-border px-3 py-2",
        isDragging && "opacity-40",
      )}
    >
      <RoomDragHandle
        {...handle}
        isDisabled={isDisabled}
        onClick={onAssign}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-sm font-medium wrap-anywhere">{member.name}</span>
        <span className="text-sm text-muted-foreground">
          {genderLabel(member.gender)} · {member.function}
        </span>
      </div>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="shrink-0 max-lg:h-control"
        disabled={isDisabled}
        aria-label={t("roomAssignments.teamAssignAria", { name: member.name })}
        onClick={onAssign}
      >
        {t("roomAssignments.assign")}
      </Button>
    </li>
  )
}
