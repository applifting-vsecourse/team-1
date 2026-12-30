import { queryOptions } from "@tanstack/react-query"
import { z } from "zod"

import { api } from "@/lib/api-client"

import { organizerEventKeys } from "@/features/events/api/queryKeys"

const genderSchema = z.enum(["FEMALE", "MALE"])
const roomWishSchema = z.object({
  name: z.string(),
  status: z.enum(["fulfilled", "unfulfilled", "impossible"]),
  roomName: z.string().nullable(),
})

const requirementsWarningSchema = z.object({
  id: z.string(),
  roommateWishesChanged: z.boolean(),
  individualAccommodationChanged: z.boolean(),
})

const participantSchema = z.object({
  requirementsWarning: requirementsWarningSchema.nullish(),
  isLocked: z.boolean().optional(),
  /** Application in the term — the id the assignment endpoints take. */
  applicationTermId: z.string(),
  applicationId: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  /** Year only; the overview tells namesakes apart with it. */
  birthYear: z.number().int(),
  gender: genderSchema,
  /** Asked to settle the accommodation individually. */
  individualAccommodation: z.boolean(),
  /** The applicant's note to that request; shown in a tooltip of the badge. */
  accommodationRequest: z.string().nullable(),
  status: z.enum(["TO_EVALUATE", "CONFIRMED", "WAITLISTED", "CANCELLED"]),
  wishes: z.array(roomWishSchema),
})
const otherTermSchema = z.object({
  termId: z.string(),
  name: z.string().nullable(),
  /** ISO dates, `2027-07-12`. */
  startsOn: z.string(),
  endsOn: z.string(),
  rooms: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      gender: genderSchema.nullable(),
      individual: z.boolean().optional(),
      isLocked: z.boolean().optional(),
      /** Capacity plus extra beds. */
      beds: z.number().int(),
      freeBeds: z.number().int(),
    }),
  ),
})
const roomMoveOptionSchema = otherTermSchema.extend({
  currentAssignment: z
    .object({
      isLocked: z.boolean(),
      room: z.object({ id: z.string(), name: z.string(), isLocked: z.boolean() }),
    })
    .nullable(),
})
const unassignedSchema = participantSchema.extend({
  /** Other terms of the same application where the room of the same name can get them too. */
  alsoInTerms: z.array(otherTermSchema),
})
/** A member of the organizing team in a term; takes a bed only once assigned (D-372). */
const teamMemberSchema = z.object({
  /** The stay in the term — the id the bed endpoint takes. */
  teamMemberTermId: z.string(),
  teamMemberId: z.string(),
  name: z.string(),
  function: z.string(),
  gender: genderSchema,
})
const assignmentRoomSchema = z.object({
  id: z.string(),
  name: z.string(),
  capacity: z.number().int(),
  extraBeds: z.number().int().min(0),
  /** Capacity plus extra beds, computed by the API. */
  beds: z.number().int(),
  gender: genderSchema.nullable(),
  /** Individual (mixed, family) room. */
  individual: z.boolean().optional(),
  isLocked: z.boolean().optional(),
  participants: z.array(participantSchema),
  /** Organizing team sleeping in the room; absent only in older responses. */
  team: z.array(teamMemberSchema).optional(),
})
const warningKindSchema = z.enum(["OVERCROWDED", "MIXED_GENDER", "CONFIRMED_WITHOUT_BED"])
const roomWarningSchema = z.object({
  kind: warningKindSchema,
  /** Set for the two room kinds. */
  roomId: z.string().nullable(),
  /** Set for CONFIRMED_WITHOUT_BED. */
  applicationTermId: z.string().nullable(),
  /** Knowingly confirmed by an organizer: shown muted, not counted. */
  acknowledged: z.boolean(),
  note: z.string().nullable(),
  acknowledgedAt: z.string().nullable(),
  acknowledgedBy: z.string().nullable(),
})
const roomWarningsSummarySchema = z.object({
  violations: z.number().int(),
  acknowledged: z.number().int(),
  confirmedWithoutBed: z.number().int(),
})
const roomAssignmentsSchema = z.object({
  eventId: z.string(),
  termId: z.string(),
  roomsPublished: z.boolean().optional(),
  rooms: z.array(assignmentRoomSchema),
  unassigned: z.array(unassignedSchema),
  unassignedTeam: z.array(teamMemberSchema).optional(),
  warnings: z.array(roomWarningSchema),
  summary: roomWarningsSummarySchema,
})

export type RoomWarning = z.infer<typeof roomWarningSchema>
export type RoomWarningKind = z.infer<typeof warningKindSchema>

export type RoomWish = z.infer<typeof roomWishSchema>

export type AssignmentTeamMember = z.infer<typeof teamMemberSchema>
export type AssignmentParticipant = z.infer<typeof participantSchema>
export type UnassignedParticipant = z.infer<typeof unassignedSchema>
export type AssignmentOtherTerm = z.infer<typeof otherTermSchema>
export type RoomMoveOption = z.infer<typeof roomMoveOptionSchema>
export type AssignmentRoom = z.infer<typeof assignmentRoomSchema>
export type RoomAssignments = z.infer<typeof roomAssignmentsSchema>

const base = (eventId: string, termId: string) =>
  `organizer/events/${encodeURIComponent(eventId)}/terms/${encodeURIComponent(termId)}/room-assignments`

export const roomAssignmentsQueryOptions = (eventId: string, termId: string) =>
  queryOptions({
    queryKey: organizerEventKeys.roomAssignments(eventId, termId),
    queryFn: async () => roomAssignmentsSchema.parse(await api.get(base(eventId, termId)).json()),
  })

export const roomMoveOptionsQuery = (eventId: string, termId: string, applicationTermId: string) =>
  queryOptions({
    queryKey: organizerEventKeys.roomMoveOptions(eventId, termId, applicationTermId),
    queryFn: async () =>
      z
        .array(roomMoveOptionSchema)
        .parse(
          await api
            .get(`${base(eventId, termId)}/${encodeURIComponent(applicationTermId)}/move-options`)
            .json(),
        ),
  })

const roomGroupOptionsSchema = z.object({
  participants: z.array(
    participantSchema.pick({ applicationId: true, firstName: true, lastName: true }),
  ),
  terms: z.array(
    otherTermSchema.omit({ rooms: true }).extend({
      room: otherTermSchema.shape.rooms.element
        .pick({ id: true, name: true, isLocked: true, freeBeds: true })
        .nullable(),
      applications: z.array(
        z.object({
          id: z.string(),
          applicationId: z.string(),
          roomAssignment: roomMoveOptionSchema.shape.currentAssignment,
        }),
      ),
    }),
  ),
})

export type RoomGroupOptions = z.infer<typeof roomGroupOptionsSchema>

export const roomGroupOptionsQuery = (eventId: string, termId: string, roomId: string) =>
  queryOptions({
    queryKey: organizerEventKeys.roomGroupOptions(eventId, termId, roomId),
    queryFn: async () =>
      roomGroupOptionsSchema.parse(
        await api
          .get(`${base(eventId, termId)}/rooms/${encodeURIComponent(roomId)}/group-options`)
          .json(),
      ),
    staleTime: 0,
    refetchOnWindowFocus: false,
  })

export type RoomGroupCommand = {
  confirmedRoomIds: string[]
  destinations: {
    termId: string
    roomId: string
    extraBeds: number
    placements: { applicationTermId: string; sourceRoomId: string | null; confirmLocked: boolean }[]
  }[]
}

export async function saveRoomGroup(
  eventId: string,
  termId: string,
  roomId: string,
  command: RoomGroupCommand,
): Promise<void> {
  await api.post(`${base(eventId, termId)}/rooms/${encodeURIComponent(roomId)}/group-assignment`, {
    json: command,
  })
}

export type RoomMove = {
  sourceRoomId: string
  otherTerms: {
    termId: string
    sourceRoomId: string | null
    destinationRoomId: string
    confirmExtraBed: boolean
    confirmLocked: boolean
  }[]
}

/**
 * Puts the participant into a room of the term, or moves them. `alsoTermIds` names other terms of
 * the same application where the room of the same name gets them too — all or nothing.
 */
export async function assignRoom(
  eventId: string,
  termId: string,
  applicationTermId: string,
  roomId: string,
  alsoTermIds: string[] = [],
  isExtraBedConfirmed = false,
  isLockedChangeConfirmed = false,
  confirmedRoomIds: string[] = [],
  move?: RoomMove,
): Promise<void> {
  await api.put(`${base(eventId, termId)}/${encodeURIComponent(applicationTermId)}`, {
    json: {
      roomId,
      ...(move ? { move } : { alsoTermIds }),
      ...(isExtraBedConfirmed ? { confirmExtraBed: true } : {}),
      ...(isLockedChangeConfirmed ? { confirmLocked: true } : {}),
      ...(confirmedRoomIds.length ? { confirmedRoomIds } : {}),
    },
  })
}

/**
 * Gives a member of the organizing team a bed in a room, or takes it away with a null room. A bed
 * that exceeds the capacity is refused with `TEAM_BED_OVER_CAPACITY` until it is confirmed.
 */
export async function setTeamBed(
  eventId: string,
  termId: string,
  teamMemberTermId: string,
  roomId: string | null,
  isOverCapacityConfirmed = false,
  confirmedRoomIds: string[] = [],
): Promise<void> {
  await api.put(
    `organizer/events/${encodeURIComponent(eventId)}/team/terms/${encodeURIComponent(termId)}/stays/${encodeURIComponent(teamMemberTermId)}/bed`,
    {
      json: {
        roomId,
        ...(isOverCapacityConfirmed ? { confirmOverCapacity: true } : {}),
        ...(confirmedRoomIds.length ? { confirmedRoomIds } : {}),
      },
    },
  )
}

/** Knowingly confirms a warning with a note only organizers of the event see. */
export async function acknowledgeRoomWarning(
  eventId: string,
  termId: string,
  warning: Pick<RoomWarning, "kind" | "roomId" | "applicationTermId">,
  note: string,
): Promise<void> {
  await api.post(
    `organizer/events/${encodeURIComponent(eventId)}/terms/${encodeURIComponent(termId)}/room-warnings/acknowledgements`,
    {
      json: {
        kind: warning.kind,
        ...(warning.roomId ? { roomId: warning.roomId } : {}),
        ...(warning.applicationTermId ? { applicationTermId: warning.applicationTermId } : {}),
        note,
      },
    },
  )
}

/** Takes the participant out of their room; they are unassigned again. */
export async function unassignRoom(
  eventId: string,
  termId: string,
  applicationTermId: string,
  isLockedChangeConfirmed = false,
  confirmedRoomIds: string[] = [],
): Promise<void> {
  const endpoint = `${base(eventId, termId)}/${encodeURIComponent(applicationTermId)}`
  const searchParams = new URLSearchParams()
  if (isLockedChangeConfirmed) searchParams.set("confirmLocked", "true")
  for (const id of confirmedRoomIds) searchParams.append("confirmedRoomIds", id)
  if (searchParams.size) await api.delete(endpoint, { searchParams })
  else await api.delete(endpoint)
}

export async function acknowledgeRoomRequirementsWarnings(
  eventId: string,
  termId: string,
  warnings: { applicationTermId: string; warningId: string }[],
): Promise<void> {
  await api.post(`${base(eventId, termId)}/acknowledge-requirements-warnings`, {
    json: { warnings },
  })
}

export async function setRoomAssignmentLock(
  eventId: string,
  termId: string,
  applicationTermId: string,
  roomId: string,
  isLocked: boolean,
): Promise<void> {
  await api.put(`${base(eventId, termId)}/${encodeURIComponent(applicationTermId)}/lock`, {
    json: { roomId, isLocked },
  })
}

const proposalSchema = z.object({
  /** Proposed rooms for confirmed participants without one; nothing is saved by the API. */
  placements: z.array(
    z.object({
      applicationTermId: z.string(),
      roomId: z.string(),
      previousRoomId: z.string().optional(),
    }),
  ),
  /** Confirmed participants without a room who got none. */
  unplaced: z.array(
    z.object({
      applicationTermId: z.string(),
      reason: z.enum(["INDIVIDUAL_ACCOMMODATION", "NO_FREE_BED"]),
    }),
  ),
  /** Wishes of the people given a bed; `matches` are the people the name stands for. */
  wishes: z.array(
    z.object({
      applicationTermId: z.string(),
      name: z.string(),
      matches: z.array(z.string()),
      fulfilled: z.boolean(),
    }),
  ),
})

export type RoomProposal = z.infer<typeof proposalSchema>
export type RoomProposalWish = RoomProposal["wishes"][number]

/** Asks for a proposal of rooms for the unassigned confirmed participants; saves nothing. */
export async function proposeRooms(eventId: string, termId: string): Promise<RoomProposal> {
  return proposalSchema.parse(await api.post(`${base(eventId, termId)}/proposal`).json())
}

/** Saves a confirmed proposal: every assignment in one transaction, or none. */
export async function saveRoomProposal(
  eventId: string,
  termId: string,
  placements: RoomProposal["placements"],
  isPublishedConfirmed: boolean,
): Promise<void> {
  await api.post(`${base(eventId, termId)}/bulk`, {
    json: { assignments: placements, ...(isPublishedConfirmed ? { confirmPublished: true } : {}) },
  })
}
