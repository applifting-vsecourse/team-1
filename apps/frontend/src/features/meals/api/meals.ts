import { keepPreviousData, queryOptions } from "@tanstack/react-query"
import { z } from "zod"

import { api } from "@/lib/api-client"
import { eventKeys, participantKeys } from "@/lib/queryKeys"

export const mealKeys = {
  own: (applicationId: string) => [...participantKeys.application(applicationId), "meals"] as const,
  event: (eventId: string) => [...eventKeys.detail(eventId), "meals"] as const,
  options: (eventId: string) => [...mealKeys.event(eventId), "options"] as const,
  summary: (eventId: string) => [...mealKeys.event(eventId), "summary"] as const,
  summaryOf: (eventId: string, termId: string | undefined, shouldIncludeRestrictions: boolean) =>
    [...mealKeys.summary(eventId), termId, shouldIncludeRestrictions] as const,
  schedule: (eventId: string) => [...mealKeys.event(eventId), "schedule"] as const,
  application: (eventId: string, applicationId: string) =>
    [...mealKeys.event(eventId), "application", applicationId] as const,
  applicationEditor: (eventId: string, applicationId: string, editorId: string) =>
    [...mealKeys.application(eventId, applicationId), "editor", editorId] as const,
  applicationState: (eventId: string, applicationId: string) =>
    [...mealKeys.event(eventId), "application-state", applicationId] as const,
  roster: (eventId: string, termId: string, search: string, filter: MealRosterFilter) =>
    [...mealKeys.event(eventId), "roster", termId, search, filter] as const,
}

const optionSchema = z.object({ id: z.string(), name: z.string() })
export type MealOption = z.infer<typeof optionSchema>

const optionsSchema = z.array(optionSchema)

const ownMealsSchema = z.object({
  applicationId: z.string(),
  eventName: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  /** The restrictions the organizer offers for the event. */
  options: optionsSchema,
  selectedOptionIds: z.array(z.string()),
  /** `null` while nothing is written. */
  allergies: z.string().nullable(),
  specialRequest: z.string().nullable(),
  /** The participant confirmed having no meal restriction. */
  noRestrictions: z.boolean(),
  /** Until the last term that is not cancelled is over (D-192); the same for both roles. */
  editable: z.boolean(),
})
export type OwnMeals = z.infer<typeof ownMealsSchema>

const kitchenContactSchema = z.object({
  applicationId: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  email: z.string(),
  phone: z.string().nullable(),
})

const mealSchema = z.object({
  id: z.string(),
  name: z.string().nullable(),
  time: z.iso.time({ precision: -1 }),
})
export type ScheduledMeal = z.infer<typeof mealSchema>

const termMealBoundsSchema = z.object({
  firstMealId: z.string().nullable(),
  lastMealId: z.string().nullable(),
})
export type TermMealBounds = z.infer<typeof termMealBoundsSchema>

const mealScheduleSchema = z.object({
  meals: z.array(mealSchema),
  defaultMealId: z.string().nullable(),
  terms: z.array(
    termMealBoundsSchema.extend({
      termId: z.string(),
      name: z.string().nullable(),
      startsOn: z.iso.date(),
      endsOn: z.iso.date(),
    }),
  ),
})
export type MealSchedule = z.infer<typeof mealScheduleSchema>
export type MealScheduleTerm = MealSchedule["terms"][number]

const mealCountsSchema = z.record(z.string(), z.number().int().nonnegative())

const kitchenTermSchema = z.object({
  snapshotProof: z.string().nullable(),
  termId: z.string(),
  name: z.string().nullable(),
  /** ISO date, `2027-07-04`. */
  startsOn: z.string(),
  endsOn: z.string(),
  meals: z.array(mealSchema),
  dailyMeals: z.array(
    z.object({
      date: z.iso.date(),
      counts: mealCountsSchema,
      /** Counts per combination of ticked options among those present; regular meal has no option ids. */
      combinations: z.array(
        z.object({
          optionIds: z.array(z.string()),
          counts: mealCountsSchema,
        }),
      ),
    }),
  ),
  total: z.number().int(),
  confirmedParticipants: z.number().int().nonnegative().optional(),
  /** Diners without any ticked restriction. */
  regular: z.number().int(),
  options: z.array(optionSchema.extend({ count: z.number().int() })),
  allergies: z.array(
    kitchenContactSchema.extend({
      allergies: z.string(),
    }),
  ),
  specialRequests: z.array(
    kitchenContactSchema.extend({
      specialRequest: z.string(),
    }),
  ),
  /** Members of the organizing team with a meal restriction. */
  team: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        optionIds: z.array(z.string()),
        allergies: z.string().nullable(),
      }),
    )
    .optional(),
  /** Later arrival / earlier departure, Prague wall time `yyyy-MM-ddTHH:mm`. */
  stays: z.array(
    kitchenContactSchema.extend({
      lateArrival: z.string().nullable(),
      earlyDeparture: z.string().nullable(),
    }),
  ),
})
export type KitchenTerm = z.infer<typeof kitchenTermSchema>

const kitchenSummarySchema = z.array(kitchenTermSchema)

const ownPath = (applicationId: string) =>
  `participant/applications/${encodeURIComponent(applicationId)}/meals`
const eventPath = (eventId: string) => `organizer/events/${encodeURIComponent(eventId)}/meals`

/** `GET /api/participant/applications/:id/meals` — offered restrictions and the ticked ones. */
export const ownMealsQueryOptions = (applicationId: string) =>
  queryOptions({
    queryKey: mealKeys.own(applicationId),
    queryFn: async (): Promise<OwnMeals> =>
      ownMealsSchema.parse(await api.get(ownPath(applicationId)).json()),
  })

/** `PUT /api/participant/applications/:id/meals` — an empty text clears the allergies. */
export async function saveOwnMeals(
  applicationId: string,
  values: {
    optionIds: string[]
    allergies: string
    specialRequest: string
    noRestrictions: boolean
  },
): Promise<OwnMeals> {
  return ownMealsSchema.parse(await api.put(ownPath(applicationId), { json: values }).json())
}

/** `GET /api/organizer/events/:id/meals/options` — the restrictions the event offers. */
export const mealOptionsQueryOptions = (eventId: string) =>
  queryOptions({
    queryKey: mealKeys.options(eventId),
    queryFn: async (): Promise<MealOption[]> =>
      optionsSchema.parse(await api.get(`${eventPath(eventId)}/options`).json()),
  })

/** `PUT /api/organizer/events/:id/meals/options` — replaces the list; options without `id` are new. */
export async function saveMealOptions(
  eventId: string,
  options: { id?: string; name: string }[],
): Promise<MealOption[]> {
  return optionsSchema.parse(
    await api.put(`${eventPath(eventId)}/options`, { json: { options } }).json(),
  )
}

/**
 * `GET /api/organizer/events/:id/meals/summary` — counts per active term; the restrictions are named only for `termId`
 * (the first term by default).
 */
export const kitchenSummaryQueryOptions = (
  eventId: string,
  termId?: string,
  shouldIncludeRestrictions = true,
) =>
  queryOptions({
    queryKey: mealKeys.summaryOf(eventId, termId, shouldIncludeRestrictions),
    queryFn: async (): Promise<KitchenTerm[]> =>
      kitchenSummarySchema.parse(
        await api
          .get(`${eventPath(eventId)}/summary`, {
            cache: "no-store",
            searchParams: {
              ...(termId ? { termId } : {}),
              ...(!shouldIncludeRestrictions && { includeRestrictions: "false" }),
            },
          })
          .json(),
      ),
    // Reopening an audited summary starts a new read rather than reusing it for the view.
    refetchOnMount: shouldIncludeRestrictions ? "always" : true,
    refetchOnWindowFocus: false,
  })

const organizerMealsSchema = ownMealsSchema
export type OrganizerMeals = z.infer<typeof organizerMealsSchema>
export type MealSelection = Parameters<typeof saveOwnMeals>[1]

const applicationPath = (eventId: string, id: string) =>
  `${eventPath(eventId)}/applications/${encodeURIComponent(id)}`

const organizerMealStateSchema = z.object({
  applicationId: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  state: z.enum(["none", "restricted", "missing"]),
  editable: z.boolean(),
})
export type OrganizerMealState = z.infer<typeof organizerMealStateSchema>

/** `GET …/applications/:id/state` — whether there are restrictions, not what they are; the read is not logged. */
export const organizerMealStateQueryOptions = (eventId: string, id: string) =>
  queryOptions({
    queryKey: mealKeys.applicationState(eventId, id),
    queryFn: async () =>
      organizerMealStateSchema.parse(await api.get(`${applicationPath(eventId, id)}/state`).json()),
  })

// Every load of the restrictions is logged: a refetch on focus would add an entry per window switch.
export const organizerMealsQueryOptions = (eventId: string, id: string, editorId?: string) =>
  queryOptions({
    queryKey: editorId
      ? mealKeys.applicationEditor(eventId, id, editorId)
      : mealKeys.application(eventId, id),
    queryFn: async ({ signal }) =>
      organizerMealsSchema.parse(
        await api.get(applicationPath(eventId, id), { signal, cache: "no-store" }).json(),
      ),
    refetchOnWindowFocus: false,
  })

export const mealRosterFilters = ["all", "missing", "none", "restricted"] as const
type MealRosterFilter = (typeof mealRosterFilters)[number]

const mealRosterSchema = z.object({
  rows: z.array(
    z.object({
      applicationId: z.string(),
      firstName: z.string(),
      lastName: z.string(),
      state: z.enum(["missing", "none", "restricted"]),
      restrictions: z.array(z.string()),
    }),
  ),
  counts: z.record(z.enum(mealRosterFilters), z.number().int().nonnegative()),
})

export const mealRosterQueryOptions = (
  eventId: string,
  termId: string,
  search: string,
  filter: MealRosterFilter,
) =>
  queryOptions({
    queryKey: mealKeys.roster(eventId, termId, search, filter),
    queryFn: async ({ signal }) =>
      mealRosterSchema.parse(
        await api
          .get(`${eventPath(eventId)}/terms/${encodeURIComponent(termId)}/participants`, {
            signal,
            searchParams: { q: search, diet: filter },
          })
          .json(),
      ),
    placeholderData: keepPreviousData,
    refetchOnWindowFocus: false,
  })

/**
 * `POST /api/organizer/events/:id/meals/summary/access` — the summary is printed or exported in the browser, so the
 * client tells the server. Wait for it before printing or exporting: the action that was not recorded does not happen.
 */
export async function recordKitchenSummaryAction(
  eventId: string,
  term: Pick<KitchenTerm, "termId" | "allergies" | "specialRequests" | "team" | "snapshotProof">,
  action: "PRINT" | "EXPORT",
): Promise<void> {
  // The applications this version of the summary names: what is printed is what is recorded.
  const applicationIds = [
    ...new Set([...term.allergies, ...term.specialRequests].map((entry) => entry.applicationId)),
  ]
  const teamMemberIds = (term.team ?? []).map((member) => member.id)
  await api.post(`${eventPath(eventId)}/summary/access`, {
    json: {
      action,
      termId: term.termId,
      applicationIds,
      teamMemberIds,
      snapshotProof: term.snapshotProof,
    },
  })
}

export async function saveOrganizerMeals(eventId: string, id: string, values: MealSelection) {
  return organizerMealsSchema.parse(
    await api.put(applicationPath(eventId, id), { json: values }).json(),
  )
}

const schedulePath = (eventId: string) => `${eventPath(eventId)}/schedule`

export const mealScheduleQueryOptions = (eventId: string) =>
  queryOptions({
    queryKey: mealKeys.schedule(eventId),
    queryFn: async () => mealScheduleSchema.parse(await api.get(schedulePath(eventId)).json()),
  })

export async function saveScheduledMeal(
  eventId: string,
  mealId: string | undefined,
  values: Pick<ScheduledMeal, "name" | "time">,
): Promise<void> {
  if (mealId === undefined) {
    await api.post(schedulePath(eventId), { json: values })
  } else {
    await api.put(`${schedulePath(eventId)}/${encodeURIComponent(mealId)}`, { json: values })
  }
}

export async function deleteScheduledMeal(eventId: string, mealId: string): Promise<void> {
  await api.delete(`${schedulePath(eventId)}/${encodeURIComponent(mealId)}`)
}

export async function saveTermMealBounds(eventId: string, termId: string, values: TermMealBounds) {
  await api.put(`${eventPath(eventId)}/terms/${encodeURIComponent(termId)}/schedule`, {
    json: values,
  })
}
