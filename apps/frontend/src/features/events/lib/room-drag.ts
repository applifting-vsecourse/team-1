import type { AssignmentTeamMember } from "@/features/events/api/room-assignments"

/** What a dragged person carries: a participant, or a member of the organizing team. */
export type ParticipantDrag = { applicationTermId: string; name: string; fromRoomId: string | null }
export type DragData =
  ParticipantDrag | { member: AssignmentTeamMember; name: string; fromRoomId: string | null }
