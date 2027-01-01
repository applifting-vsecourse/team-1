import { queryOptions } from "@tanstack/react-query"
import { z } from "zod"

import { api } from "@/lib/api-client"
import { eventModulesSchema, type EventModules } from "@/lib/event-modules"
import { eventKeys } from "@/lib/queryKeys"

import { photoUploadTransport } from "@/features/events/api/photo-upload"
import { organizerEventKeys } from "@/features/events/api/queryKeys"
import { readEventData } from "@/features/events/api/read-event-data"

export const eventTermSummarySchema = z.object({
  id: z.string(),
  name: z.string().nullable(),
  startsOn: z.string(),
  endsOn: z.string(),
  paymentDueOn: z.iso.date().nullable(),
  roomMode: z.enum(["GENDERED", "SHARED"]),
  roomCount: z.number().int(),
  /** All beds of the term's own rooms. */
  capacity: z.number().int(),
  confirmedCount: z.number().int(),
})
export type EventTermSummary = z.infer<typeof eventTermSummarySchema>

export const evaluationModeSchema = z.enum(["AUTOMATIC", "MANUAL"])
export type EvaluationMode = z.infer<typeof evaluationModeSchema>

const newEventSectionSchema = z.enum([
  "payments",
  "economics",
  "meals",
  "transport",
  "program",
  "board",
])
export type NewEventSection = z.infer<typeof newEventSectionSchema>

export const organizerEventSchema = z.object({
  id: z.string(),
  organizationId: z.string(),
  organizationName: z.string(),
  organizationContactEmail: z.string().nullable(),
  name: z.string(),
  description: z.string().nullable(),
  location: z.string().nullable(),
  contactEmail: z.string().nullable(),
  contactPhone: z.string().nullable(),
  /** Listed in the public catalog; off until the organizer turns it on. */
  publishedInCatalog: z.boolean(),
  /** File name of the page photo; `null` without one. */
  photoFileName: z.string().nullable(),
  /** Token of the application link `/apply/<publicToken>`. */
  publicToken: z.string(),
  createdAt: z.string(),
  /** The organization's first event: free of charge, with every module. */
  isFree: z.boolean(),
  termCount: z.number().int(),
  /** ISO dates of the first term start and the last term end; `null` without terms. */
  startsOn: z.string().nullable(),
  endsOn: z.string().nullable(),
  registrationScheduleChanged: z.boolean().optional(),
  /** Registration has launched and the link meets the requirements. */
  applicationsOpen: z.boolean(),
  scheduledRegistrationAt: z.string().nullable().default(null),
  registrationLaunchedAt: z.string().nullable().default(null),
  registrationLaunchBackfilled: z.boolean().optional(),
  registrationOverdue: z.boolean().default(false),
  registrationPaused: z.boolean().default(false),
  registrationPausedAt: z.string().nullable().default(null),
  registrationPausedByName: z.string().nullable().default(null),
  registrationPauseNote: z.string().nullable().default(null),
  /** The event meets or has previously met the initial setup requirements. */
  setupCompleted: z.boolean().optional(),
  /** Every offered term has started: registration is closed (D-271). */
  allTermsStarted: z.boolean(),
  evaluationMode: evaluationModeSchema,
  /** The organizer has not chosen the mode yet; `evaluationMode` is then only the stored default. */
  evaluationModePending: z.boolean(),
  /** ISO day; null means participant changes do not wait for approval. */
  cancellationStartsOn: z.string().nullable(),
  /** Free text shown to applicants; null until the organizer writes it. */
  cancellationTerms: z.string().nullable(),
  /** Days from confirmation within which the price is to be paid. */
  paymentPeriodDays: z.number().int(),
  isPaymentDateFixed: z.boolean(),
  automaticPaymentReminder: z.boolean(),
  /** The event has received an application (cancelled ones too), so the mode can no longer change. */
  evaluationModeLocked: z.boolean(),
  /** At least one application exists; the event can no longer be deleted. */
  hasApplications: z.boolean(),
  modules: eventModulesSchema,
  newSections: z.array(newEventSectionSchema).optional(),
  unvisitedSections: z.array(newEventSectionSchema).optional(),
  /** A switched-on module can no longer be switched off (an application, or the free event). */
  modulesLocked: z.boolean(),
  billingStatus: z.enum(["UNBILLED", "BILLED", "PAID"]).optional(),
  missing: z.array(z.enum(["TERM", "ROOM", "EVALUATION_MODE"])),
  /** Terms that are still offered, in chronological order. */
  terms: z.array(eventTermSummarySchema),
})
export type OrganizerEvent = z.infer<typeof organizerEventSchema>

/** `GET /api/organizer/events` — events of the organizer's organizations. */
export const eventsQueryOptions = () =>
  queryOptions({
    queryKey: eventKeys.all(),
    queryFn: async (): Promise<OrganizerEvent[]> =>
      z.array(organizerEventSchema).parse(await api.get("organizer/events").json()),
  })

/** `GET /api/organizer/events/:eventId`. */
export const eventQueryOptions = (eventId: string) =>
  queryOptions({
    queryKey: eventKeys.detail(eventId),
    queryFn: async (context): Promise<OrganizerEvent> =>
      organizerEventSchema.parse(
        await readEventData(
          context,
          api
            .get(`organizer/events/${encodeURIComponent(eventId)}`, { signal: context.signal })
            .json(),
        ),
      ),
    refetchInterval: ({ state: { data } }) => (data?.scheduledRegistrationAt ? 5_000 : false),
  })

export async function markEventSectionRead(
  eventId: string,
  section: NewEventSection,
): Promise<void> {
  await api.post(`organizer/events/${encodeURIComponent(eventId)}/sections/${section}/read`)
}

export type NewEventInput = {
  organizationId: string
  name: string
  description?: string
  location?: string
  /** Left out for the organization's free first event: the server gives it every module. */
  modules?: EventModules
}

/** `POST /api/organizer/events`. */
export async function createEvent(input: NewEventInput): Promise<OrganizerEvent> {
  return organizerEventSchema.parse(await api.post("organizer/events", { json: input }).json())
}

/** `DELETE /api/organizer/events/:eventId` — only an event nobody has applied to (409 otherwise). */
export async function deleteEvent(eventId: string): Promise<void> {
  await api.delete(`organizer/events/${encodeURIComponent(eventId)}`)
}

/** `PATCH /api/organizer/events/:eventId/evaluation-mode` — 409 once applications are open. */
export async function setEvaluationMode(
  eventId: string,
  evaluationMode: EvaluationMode,
): Promise<OrganizerEvent> {
  return organizerEventSchema.parse(
    await api
      .patch(`organizer/events/${encodeURIComponent(eventId)}/evaluation-mode`, {
        json: { evaluationMode },
      })
      .json(),
  )
}

/** `PUT /api/organizer/events/:eventId/modules` — 409 when switching one off once applications exist or in the free event. */
export async function setEventModules(
  eventId: string,
  modules: EventModules,
): Promise<OrganizerEvent> {
  return organizerEventSchema.parse(
    await api
      .put(`organizer/events/${encodeURIComponent(eventId)}/modules`, { json: modules })
      .json(),
  )
}

/** `PUT /api/organizer/events/:eventId/cancellation-start` — null clears the date. */
export async function setCancellationStart(
  eventId: string,
  cancellationStartsOn: string | null,
): Promise<OrganizerEvent> {
  return organizerEventSchema.parse(
    await api
      .put(`organizer/events/${encodeURIComponent(eventId)}/cancellation-start`, {
        json: { cancellationStartsOn },
      })
      .json(),
  )
}

export type PaymentPeriodInput =
  { paymentPeriodDays: number } | { paymentDates: { termId: string; paymentDueOn: string }[] }

/** `PUT /api/organizer/events/:eventId/payment-period`. */
export async function setPaymentPeriod(
  eventId: string,
  input: PaymentPeriodInput,
): Promise<OrganizerEvent> {
  return organizerEventSchema.parse(
    await api
      .put(`organizer/events/${encodeURIComponent(eventId)}/payment-period`, {
        json: input,
      })
      .json(),
  )
}

/** `PUT /api/organizer/events/:eventId/cancellation-terms` — the text applicants see. */
export async function setCancellationTerms(
  eventId: string,
  cancellationTerms: string,
): Promise<OrganizerEvent> {
  return organizerEventSchema.parse(
    await api
      .put(`organizer/events/${encodeURIComponent(eventId)}/cancellation-terms`, {
        json: { cancellationTerms },
      })
      .json(),
  )
}

export const CANCELLATION_TERMS_MAX_LENGTH = 2000

export type PublicPageInput = {
  name: string
  description: string
  location: string
  contactEmail: string
  contactPhone: string
  publishedInCatalog: boolean
}

/** `PATCH /api/organizer/events/:eventId/public-page` — 400 `PUBLIC_PAGE_INCOMPLETE` for the catalog. */
export async function savePublicPage(
  eventId: string,
  input: Partial<PublicPageInput>,
): Promise<OrganizerEvent> {
  return organizerEventSchema.parse(
    await api
      .patch(`organizer/events/${encodeURIComponent(eventId)}/public-page`, { json: input })
      .json(),
  )
}

/** `PUT /api/organizer/events/:eventId/photo` — the image itself is the body (JPEG / PNG, up to 2 MB). */
export async function uploadEventPhoto(
  eventId: string,
  file: File,
  onProgress?: (fraction: number) => void,
): Promise<OrganizerEvent> {
  return organizerEventSchema.parse(
    await api
      .put(`organizer/events/${encodeURIComponent(eventId)}/photo`, {
        body: file,
        ...(onProgress && { fetch: photoUploadTransport(file, onProgress) }),
        headers: { "Content-Type": file.type, "X-File-Name": encodeURIComponent(file.name) },
      })
      .json(),
  )
}

/** `DELETE /api/organizer/events/:eventId/photo`. */
export async function deleteEventPhoto(eventId: string): Promise<OrganizerEvent> {
  return organizerEventSchema.parse(
    await api.delete(`organizer/events/${encodeURIComponent(eventId)}/photo`).json(),
  )
}

/** `GET /api/organizer/events/:eventId/photo` — the image for the preview in the form. */
export const eventPhotoQueryOptions = (eventId: string, isEnabled: boolean) =>
  queryOptions({
    queryKey: organizerEventKeys.photo(eventId),
    // A data URL, so the preview needs no object URL to release.
    queryFn: async (): Promise<string> => {
      const blob = await api.get(`organizer/events/${encodeURIComponent(eventId)}/photo`).blob()
      const bytes = new Uint8Array(await blob.arrayBuffer())
      let binary = ""
      for (let i = 0; i < bytes.length; i += 0x8000) {
        binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
      }
      return `data:${blob.type};base64,${btoa(binary)}`
    },
    enabled: isEnabled,
  })

/** The photo limits the server enforces, checked here too so a bad file fails at once. */
export const EVENT_PHOTO = {
  maxBytes: 2 * 1024 * 1024,
  types: ["image/jpeg", "image/png"],
} as const
