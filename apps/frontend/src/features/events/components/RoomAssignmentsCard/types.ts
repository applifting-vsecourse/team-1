import type { ReactNode } from "react"

import type {
  AssignmentParticipant,
  AssignmentRoom,
  AssignmentTeamMember,
  RoomWarning,
} from "@/features/events/api/room-assignments"

/** What can be done with the people of one room. */
export type RoomPeopleActions = {
  onMoveParticipant: (participant: AssignmentParticipant) => void
  onRemoveParticipant: (participant: AssignmentParticipant) => void
  onToggleLock: (participant: AssignmentParticipant) => void
  onMoveTeam: (member: AssignmentTeamMember) => void
  onRemoveTeam: (member: AssignmentTeamMember) => void
}

/** The table row and the mobile card show the same room and take the same props. */
export type AssignmentRoomProps = {
  term: { eventId: string; termId: string }
  placementSequence?: number
  room: AssignmentRoom
  isParticipantsOpen: boolean
  onToggleParticipants: () => void
  /** Something is being dragged and this room can take them (a full one as an extra bed) and is not the dragged one's own. */
  isEligible: boolean
  /** Rule warnings of this room. */
  warnings: RoomWarning[]
  onAcknowledge: (warning: RoomWarning, room: AssignmentRoom) => void
  isDragActive: boolean
  actions: ReactNode
  peopleActions: RoomPeopleActions
}
