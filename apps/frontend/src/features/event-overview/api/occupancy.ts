import { queryOptions } from "@tanstack/react-query"
import { z } from "zod"

import { api } from "@/lib/api-client"

import { overviewKeys } from "@/features/event-overview/api/queryKeys"

const figuresSchema = z.object({
  capacity: z.number().int(),
  confirmed: z.number().int(),
  /** Capacity minus confirmed; negative when the term is overbooked. */
  free: z.number().int(),
  /** Beds taken by the organizing team; not part of `confirmed`. */
  team: z.number().int().optional(),
  waitlisted: z.number().int(),
})
const termOccupancySchema = figuresSchema.extend({
  id: z.string(),
  name: z.string().nullable(),
  startsOn: z.string(),
  endsOn: z.string(),
  roomMode: z.enum(["GENDERED", "SHARED"]),
  roomCount: z.number().int(),
  /** Per gender in gendered rooms, `null` with shared rooms. */
  byGender: z.object({ FEMALE: figuresSchema, MALE: figuresSchema }).nullable(),
})
const occupancySchema = z.object({
  eventId: z.string(),
  terms: z.array(termOccupancySchema),
})
export type OccupancyFigures = z.infer<typeof figuresSchema>
export type TermOccupancy = z.infer<typeof termOccupancySchema>
export type EventOccupancy = z.infer<typeof occupancySchema>

export const occupancyQueryOptions = (eventId: string) =>
  queryOptions({
    queryKey: overviewKeys.occupancy(eventId),
    queryFn: async () =>
      occupancySchema.parse(
        await api.get(`organizer/events/${encodeURIComponent(eventId)}/occupancy`).json(),
      ),
  })
