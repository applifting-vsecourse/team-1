import { queryOptions } from "@tanstack/react-query"
import { z } from "zod"

import { api } from "@/lib/api-client"

import { teamKeys } from "@/features/team/api/queryKeys"

export const teamGenderSchema = z.enum(["FEMALE", "MALE"])
export type TeamGender = z.infer<typeof teamGenderSchema>

const teamTermSchema = z.object({
  id: z.string(),
  name: z.string().nullable(),
  /** ISO dates, `2027-07-12`. */
  startsOn: z.string(),
  endsOn: z.string(),
})
export type TeamTerm = z.infer<typeof teamTermSchema>

const memberTermSchema = z.object({
  termId: z.string(),
  roomId: z.string().nullable().optional(),
  roomIsLocked: z.boolean().optional(),
  /** The room the member sleeps in during this term; `null` while without a bed. */
  roomName: z.string().nullable(),
})

const mealOptionSchema = z.object({ id: z.string(), name: z.string() })
export type TeamMealOption = z.infer<typeof mealOptionSchema>

export const teamMemberSchema = z.object({
  id: z.string(),
  name: z.string(),
  /** Free text; the dialog only suggests the usual ones. */
  function: z.string(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  gender: teamGenderSchema,
  mealOptionIds: z.array(z.string()).default([]),
  allergies: z.string().nullable().default(null),
  terms: z.array(memberTermSchema),
})
export type TeamMember = z.infer<typeof teamMemberSchema>

const teamSchema = z.object({
  /** The event's active terms the members can be enrolled in. */
  terms: z.array(teamTermSchema),
  /** The meal options of the event a member can be restricted to. */
  mealOptions: z.array(mealOptionSchema).default([]),
  members: z.array(teamMemberSchema),
})
export type Team = z.infer<typeof teamSchema>

export type TeamMemberInput = {
  name: string
  function: string
  /** Blank means none. */
  email: string
  /** Blank means none. */
  phone: string
  gender: TeamGender
  termIds: string[]
  mealOptionIds: string[]
  /** Blank means none. */
  allergies: string
}

const teamPath = (eventId: string) => `organizer/events/${encodeURIComponent(eventId)}/team`

/** `GET /api/organizer/events/:eventId/team` — the members by name and the terms they can join. */
export const teamQueryOptions = (eventId: string) =>
  queryOptions({
    queryKey: teamKeys.list(eventId),
    queryFn: async ({ signal }) =>
      teamSchema.parse(await api.get(teamPath(eventId), { signal }).json()),
  })

/** `POST /api/organizer/events/:eventId/team`. */
export async function createTeamMember(
  eventId: string,
  input: TeamMemberInput,
): Promise<TeamMember> {
  return teamMemberSchema.parse(await api.post(teamPath(eventId), { json: input }).json())
}

/** `PATCH /api/organizer/events/:eventId/team/:memberId`. */
export async function updateTeamMember(
  eventId: string,
  memberId: string,
  input: TeamMemberInput,
  confirmedRoomIds: string[] = [],
): Promise<TeamMember> {
  const json = confirmedRoomIds.length ? { ...input, confirmedRoomIds } : input
  return teamMemberSchema.parse(
    await api.patch(`${teamPath(eventId)}/${encodeURIComponent(memberId)}`, { json }).json(),
  )
}

/** `DELETE /api/organizer/events/:eventId/team/:memberId` — frees the member's beds. */
export async function removeTeamMember(
  eventId: string,
  memberId: string,
  confirmedRoomIds: string[] = [],
): Promise<void> {
  const options = confirmedRoomIds.length ? { json: { confirmedRoomIds } } : undefined
  await api.delete(`${teamPath(eventId)}/${encodeURIComponent(memberId)}`, options)
}
