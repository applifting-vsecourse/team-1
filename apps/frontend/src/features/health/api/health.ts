import { queryOptions } from "@tanstack/react-query"
import { z } from "zod"

import { api } from "@/lib/api-client"
import { organizerKeys, participantKeys } from "@/lib/queryKeys"

export const healthKeys = {
  own: (applicationId: string) =>
    [...participantKeys.application(applicationId), "health"] as const,
  organizer: (applicationId: string) =>
    [...organizerKeys.application(applicationId), "health"] as const,
  organizerView: (applicationId: string, viewId: string) =>
    [...healthKeys.organizer(applicationId), viewId] as const,
}

export const healthSchema = z.object({
  applicationId: z.string(),
  eventName: z.string(),
  firstName: z.string(),
  lastName: z.string(),
  /** `null` while the participant has not filled it in. */
  note: z.string().nullable(),
  /** The first entry is possible: a term is not over or cancelled. */
  editable: z.boolean(),
  /** The participant confirmed having no health restriction; never with a note. */
  noRestriction: z.boolean(),
  /** When the explicit consent was given (ISO datetime); `null` together with the note. */
  consentAt: z.string().datetime().nullable(),
  /** The participant's change request awaiting the organizer; empty note = removal. */
  pendingRequest: z.object({ note: z.string(), createdAt: z.string() }).nullable(),
})
export type Health = z.infer<typeof healthSchema>

const ownPath = (applicationId: string) =>
  `participant/applications/${encodeURIComponent(applicationId)}/health`

/** `GET /api/participant/applications/:id/health` — the participant's own restriction. */
export const ownHealthQueryOptions = (applicationId: string) =>
  queryOptions({
    queryKey: healthKeys.own(applicationId),
    queryFn: async (): Promise<Health> =>
      healthSchema.parse(await api.get(ownPath(applicationId)).json()),
  })

/** `PUT /api/participant/applications/:id/health` — an empty note removes it. */
export async function saveHealth(
  applicationId: string,
  values: { note: string; consent: boolean; noRestriction?: boolean },
): Promise<Health> {
  return healthSchema.parse(await api.put(ownPath(applicationId), { json: values }).json())
}

/** `POST /api/participant/applications/:id/health-change-requests` — once the data is filled in. */
export async function requestHealthChange(
  applicationId: string,
  values: { note: string; consent: boolean },
): Promise<void> {
  await api.post(
    `participant/applications/${encodeURIComponent(applicationId)}/health-change-requests`,
    {
      json: values,
    },
  )
}

/** `GET /api/organizer/applications/:id/health` — organizers of the organization only. */
export const organizerHealthQueryOptions = (applicationId: string, viewId: string) =>
  queryOptions({
    queryKey: healthKeys.organizerView(applicationId, viewId),
    queryFn: async ({ signal }): Promise<Health> =>
      healthSchema.parse(
        await api
          .get(`organizer/applications/${encodeURIComponent(applicationId)}/health`, {
            cache: "no-store",
            signal,
          })
          .json(),
      ),
    // Each opening gets its own audited read. Background refreshes would interrupt editing.
    gcTime: 0,
    staleTime: "static",
  })

/**
 * `PUT /api/organizer/applications/:id/health` — the organizer writes the first restriction (or
 * "no restriction") for the participant, only with the applicant's consent confirmed (D-191).
 */
export async function saveOrganizerHealth(
  applicationId: string,
  values: { note: string; noRestriction: boolean; consentConfirmed: boolean },
): Promise<Health> {
  return healthSchema.parse(
    await api
      .put(`organizer/applications/${encodeURIComponent(applicationId)}/health`, { json: values })
      .json(),
  )
}
