import type { RoomGroupCommand, RoomGroupOptions } from "@/features/events/api/room-assignments"

type Person = { id: string; name: string; applicationId: string } & Pick<
  RoomGroupOptions["terms"][number]["applications"][number],
  "roomAssignment"
>

export type GroupTerm = Omit<RoomGroupOptions["terms"][number], "applications"> & {
  people: Person[]
}

export function groupTerms(options: RoomGroupOptions): GroupTerm[] {
  return options.terms.map(({ applications, ...term }) => {
    const byPerson = new Map(
      applications.map((application) => [application.applicationId, application]),
    )
    return {
      ...term,
      people: options.participants.flatMap(({ applicationId, firstName, lastName }) => {
        const application = byPerson.get(applicationId)
        if (!application) return []
        return [{ ...application, name: `${firstName} ${lastName}` }]
      }),
    }
  })
}

export function defaultGroupSelection(terms: GroupTerm[]) {
  return terms.flatMap(({ room, people }) =>
    room && !room.isLocked
      ? people
          .filter(({ roomAssignment }) => !roomAssignment)
          .slice(0, Math.max(0, room.freeBeds))
          .map(({ id }) => id)
      : [],
  )
}

export function selectedDestinations(terms: GroupTerm[], selection: ReadonlySet<string>) {
  return terms.flatMap((term) => {
    if (!term.room) return []
    const people = term.people.filter(({ id }) => selection.has(id))
    if (!people.length) return []
    const room = term.room
    const lockedRooms = new Map<string, string>(room.isLocked ? [[room.id, room.name]] : [])
    for (const { roomAssignment } of people) {
      if (roomAssignment?.room.isLocked) {
        lockedRooms.set(roomAssignment.room.id, roomAssignment.room.name)
      }
    }
    return [
      {
        ...term,
        room,
        people,
        lockedRooms,
        extraBeds: Math.max(0, people.length - Math.max(0, room.freeBeds)),
      },
    ]
  })
}

export type GroupDestination = ReturnType<typeof selectedDestinations>[number]

export function groupCommand(destinations: GroupDestination[]): RoomGroupCommand {
  return {
    confirmedRoomIds: [
      ...new Set(destinations.flatMap(({ lockedRooms }) => [...lockedRooms.keys()])),
    ],
    destinations: destinations.map(({ termId, room, extraBeds, people }) => ({
      termId,
      roomId: room.id,
      extraBeds,
      placements: people.map(({ id, roomAssignment }) => ({
        applicationTermId: id,
        sourceRoomId: roomAssignment?.room.id ?? null,
        confirmLocked: roomAssignment?.isLocked ?? false,
      })),
    })),
  }
}
