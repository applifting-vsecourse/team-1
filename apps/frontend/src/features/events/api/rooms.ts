import { queryOptions } from "@tanstack/react-query"
import { z } from "zod"

import { api } from "@/lib/api-client"

import { organizerEventKeys } from "@/features/events/api/queryKeys"

export const roomModeSchema = z.enum(["GENDERED", "SHARED"])
const roomSchema = z.object({
  id: z.string(),
  name: z.string(),
  capacity: z.number().int().min(1),
  /** Extra beds (přistýlky) of the room in this term; each is one more bed. */
  extraBeds: z.number().int().min(0),
  /** Capacity plus extra beds, computed by the API. */
  beds: z.number().int().min(1),
  gender: z.enum(["FEMALE", "MALE"]).nullable(),
  /** Individual (mixed, family) room: no gender, counted into the capacity by occupancy. */
  individual: z.boolean().optional(),
  isLocked: z.boolean().optional(),
  /** Confirmed people in an individual room by gender: what it adds to the capacity. */
  occupiedBy: z.object({ FEMALE: z.number().int(), MALE: z.number().int() }).optional(),
})
const termRoomsSchema = z.object({
  eventId: z.string(),
  eventName: z.string(),
  organizationName: z.string(),
  termId: z.string(),
  termName: z.string().nullable(),
  /** ISO dates, `2027-07-12`. */
  startsOn: z.string(),
  endsOn: z.string(),
  roomMode: roomModeSchema,
  /** Confirmed participants see their room. */
  roomsPublished: z.boolean(),
  rooms: z.array(roomSchema),
  capacity: z.object({
    FEMALE: z.number().int(),
    MALE: z.number().int(),
    total: z.number().int(),
    /** All beds in individual rooms; only the occupied ones are in the capacity above. */
    individualBeds: z.number().int().optional(),
  }),
})
export type Room = z.infer<typeof roomSchema>
export type RoomMode = z.infer<typeof roomModeSchema>
export type TermRooms = z.infer<typeof termRoomsSchema>
export type RoomInput = Omit<Room, "id" | "extraBeds" | "beds">
/** Gender chosen for an existing room when a term switches to gendered rooms. */
export type RoomGender = { id: string; gender: "FEMALE" | "MALE" }

const base = (eventId: string, termId: string) =>
  `organizer/events/${encodeURIComponent(eventId)}/terms/${encodeURIComponent(termId)}`

export const roomsQueryOptions = (eventId: string, termId: string) =>
  queryOptions({
    queryKey: organizerEventKeys.rooms(eventId, termId),
    queryFn: async () =>
      termRoomsSchema.parse(await api.get(`${base(eventId, termId)}/rooms`).json()),
  })

const stayChangeSchema = z.object({
  id: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  kind: z.enum(["arrival", "departure"]),
})

const nightlyOccupancySchema = z.object({
  beds: z.number().int().nonnegative(),
  nights: z.array(
    z.object({
      startsOn: z.iso.date(),
      endsOn: z.iso.date(),
      occupied: z.number().int().nonnegative(),
    }),
  ),
  rooms: z.array(
    roomSchema.pick({ id: true, name: true, gender: true, beds: true }).extend({
      nights: z.array(
        z.object({
          startsOn: z.iso.date(),
          occupied: z.number().int().nonnegative(),
          changes: z.array(stayChangeSchema),
        }),
      ),
    }),
  ),
})

export type NightlyOccupancy = z.infer<typeof nightlyOccupancySchema>
export type NightlyStayChange = z.infer<typeof stayChangeSchema>

export const nightlyOccupancyQueryOptions = (eventId: string, termId: string) =>
  queryOptions({
    queryKey: organizerEventKeys.nightlyOccupancy(eventId, termId),
    queryFn: async () =>
      nightlyOccupancySchema.parse(
        await api.get(`${base(eventId, termId)}/rooms/nightly-occupancy`).json(),
      ),
  })

export async function saveRoom(
  eventId: string,
  termId: string,
  input: RoomInput,
  id?: string,
): Promise<void> {
  const path = `${base(eventId, termId)}/rooms${id ? `/${encodeURIComponent(id)}` : ""}`
  if (id) await api.put(path, { json: input })
  else await api.post(path, { json: input })
}
/** Sets the extra beds of one room of the term; only this term changes. */
export async function setExtraBeds(
  eventId: string,
  termId: string,
  roomId: string,
  extraBeds: number,
): Promise<void> {
  await api.patch(`${base(eventId, termId)}/rooms/${encodeURIComponent(roomId)}/extra-beds`, {
    json: { extraBeds },
  })
}
export async function setRoomLock(
  eventId: string,
  termId: string,
  id: string,
  isLocked: boolean,
): Promise<void> {
  await api.put(`${base(eventId, termId)}/rooms/${encodeURIComponent(id)}/lock`, {
    json: { isLocked },
  })
}
export async function deleteRoom(
  eventId: string,
  termId: string,
  id: string,
  isLockConfirmed = false,
): Promise<void> {
  const path = `${base(eventId, termId)}/rooms/${encodeURIComponent(id)}`
  if (isLockConfirmed) await api.delete(path, { json: { confirmLocked: true } })
  else await api.delete(path)
}
/** Publishes the room assignment of the term to the confirmed participants, or takes it back. */
export async function setRoomsPublished(
  eventId: string,
  termId: string,
  isPublished: boolean,
): Promise<void> {
  await api.patch(`${base(eventId, termId)}/rooms-published`, {
    json: { published: isPublished },
  })
}
/** `rooms` carries a gender for every existing room when switching to gendered rooms. */
export async function setRoomMode(
  eventId: string,
  termId: string,
  roomMode: RoomMode,
  rooms: RoomGender[] = [],
): Promise<void> {
  await api.patch(`${base(eventId, termId)}/room-mode`, { json: { roomMode, rooms } })
}
/** What a copy does with the rooms the target term already has. */
export type RoomCopyStrategy = "ADD" | "REPLACE"
/** One-off copy of the rooms of another term of the event; the copies are independent. */
export async function copyRooms(
  eventId: string,
  termId: string,
  sourceTermId: string,
  strategy: RoomCopyStrategy,
  shouldIncludeExtraBeds: boolean,
): Promise<void> {
  await api.post(`${base(eventId, termId)}/rooms/copy`, {
    json: { sourceTermId, strategy, includeExtraBeds: shouldIncludeExtraBeds },
  })
}
/** One bulk create: `count` shared rooms, or `countFemale` + `countMale` in a gendered term; at most 200 in sum. */
export type BulkRoomsInput = {
  capacity: number
  firstNumber: number
  count?: number
  countFemale?: number
  countMale?: number
}
const bulkRoomsResultSchema = z.object({
  created: z.array(z.string()),
  skipped: z.array(z.string()),
})
/** Names created, and names skipped because the term already has a room with that name. */
export type BulkRoomsResult = z.infer<typeof bulkRoomsResultSchema>
/** Creates the rooms of one request; rooms whose name already exists are skipped, not refused. */
export async function createRoomsBulk(
  eventId: string,
  termId: string,
  input: BulkRoomsInput,
): Promise<BulkRoomsResult> {
  return bulkRoomsResultSchema.parse(
    await api.post(`${base(eventId, termId)}/rooms/bulk`, { json: input }).json(),
  )
}

const removedRoomsSchema = z.object({
  deletedCount: z.number().int().nonnegative(),
  deletedBeds: z.number().int().nonnegative(),
  skipped: z.array(
    z.object({ id: z.string(), name: z.string(), reason: z.enum(["OCCUPIED", "LOCKED"]) }),
  ),
})

export type RemovedRooms = z.infer<typeof removedRoomsSchema>

export async function deleteRooms(
  eventId: string,
  termId: string,
  roomIds: string[],
  confirmedLockedRoomIds: string[],
): Promise<RemovedRooms> {
  return removedRoomsSchema.parse(
    await api
      .post(`${base(eventId, termId)}/rooms/bulk-delete`, {
        json: { roomIds, confirmedLockedRoomIds },
      })
      .json(),
  )
}
