import { useTranslation } from "react-i18next"

import { cn } from "@/lib/utils"

import type {
  AssignmentTeamMember,
  UnassignedParticipant,
} from "@/features/events/api/room-assignments"

import { UnassignedDropZone } from "./UnassignedDropZone"
import { UnassignedHeader } from "./UnassignedHeader"
import { UnassignedParticipants } from "./UnassignedParticipants"
import { UnassignedTeamGroup } from "./UnassignedTeamGroup"

/**
 * The panel of the participants without a room (confirmed and to evaluate): search, rows to drag or
 * assign through the dialog, and a drop target that removes a person from their room. In the
 * assignment it is the narrow column on the left (paged); in the Pokoje view it is a full
 * width section with all the names.
 */
export function UnassignedPanel({
  eventId,
  unassigned,
  isNobodyAssigned,
  hasRooms,
  isDragActive,
  isFullWidth = false,
  highlightedParticipant,
  unassignedTeam = [],
  onAssignTeam,
  panelRef = () => undefined,
  onAssign,
  className,
}: {
  eventId: string
  unassigned: UnassignedParticipant[]
  isNobodyAssigned: boolean
  hasRooms: boolean
  /** A person sitting in a room is being dragged, so the panel is a valid target. */
  isDragActive: boolean
  isFullWidth?: boolean
  highlightedParticipant?: string
  panelRef?: (element: HTMLDivElement | null) => void
  onAssign?: (participant: UnassignedParticipant) => void
  /** Organizing team without a bed in this term; listed apart from the participants. */
  unassignedTeam?: AssignmentTeamMember[]
  onAssignTeam?: (member: AssignmentTeamMember) => void
  className?: string
}) {
  const { t } = useTranslation("events")
  const count = unassigned.length + unassignedTeam.length
  const hasUnassignedTeam = unassignedTeam.length > 0
  return (
    <UnassignedDropZone
      panelRef={panelRef}
      isDragActive={isDragActive}
      className={cn(
        "flex shrink-0 flex-col rounded-lg border border-border-strong bg-card nested:border-border",
        className,
      )}
    >
      <UnassignedHeader
        count={count}
        hasTeam={hasUnassignedTeam}
        isAllDone={count === 0 && !isNobodyAssigned}
      />
      {hasUnassignedTeam && onAssignTeam ? (
        <UnassignedTeamGroup
          members={unassignedTeam}
          isDisabled={!hasRooms}
          onAssign={onAssignTeam}
        />
      ) : null}
      {unassigned.length === 0 ? (
        <p className="border-t border-border px-3 pt-3 pb-4 text-sm text-muted-foreground">
          {t(isNobodyAssigned ? "roomAssignments.noConfirmed" : "roomAssignments.allAssigned")}
        </p>
      ) : (
        <UnassignedParticipants
          eventId={eventId}
          unassigned={unassigned}
          isFullWidth={isFullWidth}
          isDisabled={!hasRooms}
          highlightedParticipant={highlightedParticipant}
          onAssign={onAssign}
        />
      )}
    </UnassignedDropZone>
  )
}
