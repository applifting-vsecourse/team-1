import type { ReactNode } from "react"

import type {
  AssignmentParticipant,
  AssignmentRoom,
  AssignmentTeamMember,
  RoomWarning,
} from "@/features/events/api/room-assignments"

/** What the screen adds to a room of the overview; the sheet for the paper has no controls. */
export type RoomControls = {
  canEdit: boolean
  /** Something is being dragged and this room can take them. */
  isEligible: boolean
  isDragActive: boolean
  highlightedParticipant?: string
  selection?: { isSelected: boolean; isSkipped: boolean; onChange: (isChecked: boolean) => void }
  isBedListOpen: boolean
  onToggleBedList: () => void
  term: { eventId: string; termId: string }
  warnings: RoomWarning[]
  onAcknowledge: (warning: RoomWarning, room: AssignmentRoom) => void
  actions: ReactNode
  onMoveTeam: (member: AssignmentTeamMember) => void
  onRemoveTeam: (member: AssignmentTeamMember) => void
  onMove: (participant: AssignmentParticipant) => void
  onRemove: (participant: AssignmentParticipant) => void
  onToggleLock: (participant: AssignmentParticipant) => void
}
