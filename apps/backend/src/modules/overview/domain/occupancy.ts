import {
  computeAvailablePlaces,
  computeRoomCapacity,
  computeSharedFreePlaces,
  computeTeamOccupancy,
  computeTermCapacity,
  countByGender,
  RoomCapacity,
} from "@/modules/applications/domain/capacity"
import { RoomMode } from "@/modules/events/domain/rooms"
import { Gender, GENDERS } from "@/shared/domain/gender"

/** What the repository reads for one term: the genders of its applicants per status. */
export type TermApplicants = {
  id: string
  name: string | null
  startsOn: string
  endsOn: string
  /** Room mode and rooms belong to the term (US-99). */
  roomMode: RoomMode
  rooms: RoomCapacity[]
  confirmed: Gender[]
  waitlisted: Gender[]
}

export type EventOccupancySource = {
  eventId: string
  terms: TermApplicants[]
}

export type OccupancyFigures = {
  capacity: number
  confirmed: number
  /** Not clamped at zero: an overbooked term shows a negative number (docs/PROJEKT.md, section 9). */
  free: number
  /** Beds taken by the organizing team; they are in `free`, not in `confirmed`. */
  team: number
  waitlisted: number
}

export type TermOccupancy = OccupancyFigures & {
  id: string
  name: string | null
  startsOn: string
  endsOn: string
  roomMode: RoomMode
  /** Number of rooms of the term. */
  roomCount: number
  /** Per gender in gendered rooms, `null` with shared rooms (one summary per term). */
  byGender: Record<Gender, OccupancyFigures> | null
}

export type EventOccupancy = {
  eventId: string
  terms: TermOccupancy[]
}

/**
 * Occupancy per term for the overview (US-29). Capacity and free places come
 * from `capacity.ts`, so the numbers always match the applications list.
 */
export function computeEventOccupancy(source: EventOccupancySource): EventOccupancy {
  const terms = source.terms.map((term): TermOccupancy => {
    const { rooms, roomMode } = term
    const shared = roomMode === "SHARED"
    const sharedCapacity = computeRoomCapacity(rooms).total
    const genderedCapacity = computeTermCapacity(rooms)
    const confirmed = countByGender(term.confirmed.map((gender) => ({ gender })))
    const waitlisted = countByGender(term.waitlisted.map((gender) => ({ gender })))
    const team = computeTeamOccupancy(rooms)
    const base = {
      id: term.id,
      name: term.name,
      startsOn: term.startsOn,
      endsOn: term.endsOn,
      roomMode,
      roomCount: rooms.length,
    }

    if (shared) {
      const free = computeSharedFreePlaces(rooms, term.confirmed.length)
      return {
        ...base,
        capacity: sharedCapacity,
        confirmed: term.confirmed.length,
        free,
        team: team.total,
        waitlisted: term.waitlisted.length,
        byGender: null,
      }
    }

    const free = computeAvailablePlaces(rooms, term.confirmed)
    const byGender = {} as Record<Gender, OccupancyFigures>
    for (const gender of GENDERS) {
      byGender[gender] = {
        capacity: genderedCapacity[gender],
        confirmed: confirmed[gender],
        free: free[gender],
        team: team[gender],
        waitlisted: waitlisted[gender],
      }
    }
    return {
      ...base,
      capacity: byGender.FEMALE.capacity + byGender.MALE.capacity,
      confirmed: term.confirmed.length,
      free: byGender.FEMALE.free + byGender.MALE.free,
      team: team.total,
      waitlisted: term.waitlisted.length,
      byGender,
    }
  })

  return { eventId: source.eventId, terms }
}
