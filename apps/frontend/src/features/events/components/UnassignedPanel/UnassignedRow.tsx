import { useDraggable } from "@dnd-kit/core"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

import type { UnassignedParticipant } from "@/features/events/api/room-assignments"
import { ParticipantGenderIcon } from "@/features/events/components/ParticipantGenderIcon"
import { RoomApplicationName } from "@/features/events/components/RoomApplicationName"
import { RoomDragHandle } from "@/features/events/components/RoomDragHandle"
import { RoomStatusIcon } from "@/features/events/components/RoomStatusIcon"
import { useAssignmentLabels } from "@/features/events/hooks/useAssignmentLabels"
import {
  focusHighlightedParticipant,
  participantHighlightClass,
} from "@/features/events/lib/participant-highlight"
import { participantName } from "@/features/events/lib/room-assignment-labels"
import type { DragData } from "@/features/events/lib/room-drag"

/** A confirmed / to-evaluate participant without a room: name, gender and status, and "Assign". */
export function UnassignedRow({
  eventId,
  participant,
  isHighlighted = false,
  isFirst,
  isDisabled,
  onAssign,
}: {
  eventId: string
  participant: UnassignedParticipant
  isHighlighted?: boolean
  isFirst: boolean
  isDisabled: boolean
  onAssign?: () => void
}) {
  const { t } = useTranslation("events")
  const { statusLabel } = useAssignmentLabels()
  const name = participantName(participant)
  const data: DragData = {
    applicationTermId: participant.applicationTermId,
    name,
    fromRoomId: null,
  }
  const { attributes, listeners, setActivatorNodeRef, setNodeRef, isDragging } = useDraggable({
    id: `row:${participant.applicationTermId}`,
    data,
    disabled: isDisabled || !onAssign,
  })
  return (
    <li
      ref={isHighlighted ? focusHighlightedParticipant : undefined}
      tabIndex={isHighlighted ? -1 : undefined}
      data-participant-highlighted={isHighlighted || undefined}
      className={cn(
        "flex items-center gap-3 px-3 py-2",
        isHighlighted && participantHighlightClass,
        !isFirst && "border-t border-border",
        isDragging && "opacity-40",
      )}
    >
      <div
        ref={setNodeRef}
        className="flex min-w-0 flex-1 items-center gap-2"
      >
        {onAssign ? (
          <RoomDragHandle
            attributes={attributes}
            listeners={listeners}
            setActivatorNodeRef={setActivatorNodeRef}
            name={name}
            isDisabled={isDisabled}
            onClick={onAssign}
          />
        ) : null}
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <RoomApplicationName
              eventId={eventId}
              applicationId={participant.applicationId}
              name={name}
              className="text-sm font-medium"
            />
            {participant.individualAccommodation ? (
              <RoomStatusIcon
                kind="individual"
                name={name}
                note={participant.accommodationRequest}
              />
            ) : null}
          </span>
          <span className="flex items-center gap-1 text-sm text-muted-foreground">
            <ParticipantGenderIcon gender={participant.gender} />
            {statusLabel(participant.status)}
          </span>
        </div>
      </div>
      {onAssign ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="shrink-0 max-lg:h-control"
          disabled={isDisabled}
          aria-label={t("roomAssignments.assignAria", { name })}
          onClick={onAssign}
        >
          {t("roomAssignments.assign")}
        </Button>
      ) : null}
    </li>
  )
}
