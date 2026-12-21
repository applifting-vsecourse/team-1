import { Prisma } from "@/generated/prisma/client"

/**
 * What the capacity of a term needs from its rooms (`RoomCapacity`): the beds, the gender, the
 * individual flag (US-145), the genders of the confirmed people who sleep in an individual room
 * (their beds count into the capacity of those genders by occupancy) and the beds taken by the
 * organizing team (US-93), which come off the free beds of their room.
 * The one select every query that feeds a capacity calculation uses.
 */
export const ROOM_CAPACITY_SELECT = {
  capacity: true,
  extraBeds: true,
  gender: true,
  individual: true,
  assignments: {
    where: {
      OR: [
        { teamMemberTermId: { not: null } },
        { room: { individual: true }, applicationTerm: { status: "CONFIRMED" } },
      ],
    },
    select: {
      applicationTerm: { select: { application: { select: { gender: true } } } },
      // The member's gender is not needed: a team bed comes off the room's pool, not the member's.
      teamMemberTerm: { select: { id: true } },
    },
  },
} satisfies Prisma.RoomSelect
