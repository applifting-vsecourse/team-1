import {
  findSameNamedRoom,
  hasUnconfirmedRoomLock,
  isAssignmentChangeBlocked,
  isRoomMoveOutdated,
  type RoomMoveOption,
} from "@/modules/events/domain/room-assignment"

type Participant = { applicationId: string; firstName: string; lastName: string }
type GroupApplication = {
  id: string
  applicationId: string
  roomAssignment: RoomMoveOption["currentAssignment"]
}

export type RoomGroupState = {
  roomName: string
  participants: Participant[]
  terms: (Pick<RoomMoveOption, "termId" | "name" | "startsOn" | "endsOn" | "rooms"> & {
    applications: GroupApplication[]
  })[]
}

type Placement = {
  applicationTermId: string
  sourceRoomId: string | null
  confirmLocked: boolean
}

export type GroupAssignmentCommand = {
  confirmedRoomIds: string[]
  destinations: { termId: string; roomId: string; extraBeds: number; placements: Placement[] }[]
}

export function groupAssignmentOptions(state: RoomGroupState) {
  return {
    participants: state.participants,
    terms: state.terms.flatMap(({ rooms, applications, ...term }) => {
      const room = findSameNamedRoom(rooms, state.roomName) ?? null
      const candidates = applications.filter(
        ({ roomAssignment }) => !room || roomAssignment?.room.id !== room.id,
      )
      return candidates.length ? [{ ...term, room, applications: candidates }] : []
    }),
  }
}

export function planGroupDestination(
  state: RoomGroupState,
  destination: GroupAssignmentCommand["destinations"][number],
  confirmedRoomIds: string[],
) {
  const term = state.terms.find(({ termId }) => termId === destination.termId)
  if (!term || !term.rooms.some(({ id }) => id === destination.roomId)) {
    return { error: "FORBIDDEN" } as const
  }
  const room = findSameNamedRoom(term.rooms, state.roomName)
  if (room?.id !== destination.roomId) return { error: "ROOM_MOVE_OUTDATED" } as const

  const applications = new Map(
    term.applications.map((application) => [application.id, application]),
  )
  const changes: { application: GroupApplication; addExtraBed: boolean }[] = []
  let free = Math.max(0, room.freeBeds)
  for (const placement of destination.placements) {
    const application = applications.get(placement.applicationTermId)
    if (!application) return { error: "FORBIDDEN" } as const
    const current = application.roomAssignment
    if (current?.room.id === room.id) continue
    if (isRoomMoveOutdated(current?.room.id ?? null, placement.sourceRoomId, room.id)) {
      return { error: "ROOM_MOVE_OUTDATED" } as const
    }
    const assignment = current && { roomId: current.room.id, isLocked: current.isLocked }
    if (isAssignmentChangeBlocked(assignment, room.id, placement.confirmLocked)) {
      return { error: "ROOM_ASSIGNMENT_LOCKED" } as const
    }
    if (hasUnconfirmedRoomLock(current?.room ?? null, room, confirmedRoomIds)) {
      return { error: "ROOM_LOCKED" } as const
    }
    changes.push({ application, addExtraBed: free <= 0 })
    free -= 1
  }
  if (changes.filter(({ addExtraBed }) => addExtraBed).length > destination.extraBeds) {
    return { error: "ROOM_FULL" } as const
  }
  return { changes }
}
