import type { TeamMember } from "@/features/team/api/team"

export function lockedMemberRooms(stays: TeamMember["terms"]) {
  return stays.flatMap(({ roomId, roomName, roomIsLocked: isLocked }) =>
    isLocked && roomId && roomName ? [{ id: roomId, name: roomName }] : [],
  )
}
