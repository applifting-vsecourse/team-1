import { queryOptions } from "@tanstack/react-query"
import { z } from "zod"

import { api } from "@/lib/api-client"
import { applicationKeys, eventKeys } from "@/lib/queryKeys"

/** A ride with a place and time, or own transport: the participant gets there alone. */
const kindSchema = z.enum(["SCHEDULED", "OWN"])

const optionSchema = z.object({
  id: z.string(),
  kind: kindSchema,
  /** Empty for own transport: the UI shows the translated name. */
  name: z.string(),
  /** Empty for own transport. */
  departurePlace: z.string().nullable(),
  /** ISO instant; empty for own transport. */
  departureAt: z.string().nullable(),
  /** Free text for the participant: address, where to park, what to bring. */
  instructions: z.string().nullable(),
})
/** Who will not be on a ride with a capacity (D-240); empty for the others. */
const absentShape = {
  applicationId: z.string(),
  name: z.string(),
  reason: z.enum(["LATE_ARRIVAL", "EARLY_DEPARTURE", "OWN_TRANSPORT", "NOT_CHOSEN"]),
  /** Prague wall time of the late arrival or early departure. */
  at: z.string().nullable(),
}
const reportShape = {
  /** Seats of a ride, only informative. */
  capacity: z.number().int().nullable(),
  /** People over the capacity, counted by the server: 0 while they fit. */
  exceededBy: z.number().int(),
}
const summarySchema = optionSchema.extend({
  participantsCount: z.number().int(),
  ...reportShape,
  /** `exceededBy` if one more person chose it. */
  exceededByNextChoice: z.number().int(),
})
const termSchema = z.object({
  termId: z.string(),
  termName: z.string().nullable(),
  /** ISO dates, `2027-07-12`. */
  startsOn: z.string(),
  endsOn: z.string(),
})
const eventTransportSchema = z.object({
  eventName: z.string(),
  terms: z.array(termSchema.extend({ transports: z.array(summarySchema) })),
})
const participantsSchema = termSchema.extend({
  ...reportShape,
  /** Who chose the ride, the number `exceededBy` is counted from. */
  taken: z.number().int(),
  /** Only for print; the phone is read for the printed list. */
  absent: z.array(z.object({ ...absentShape, phone: z.string().nullable() })),
  name: z.string(),
  kind: kindSchema,
  participants: z.array(
    z.object({
      applicationId: z.string(),
      name: z.string(),
      email: z.string(),
      phone: z.string().nullable(),
    }),
  ),
})
const termParticipantsSchema = z.object({
  isEditable: z.boolean(),
  participants: z.array(
    z.object({
      applicationId: z.string(),
      name: z.string(),
      transportId: z.string().nullable(),
      isEditable: z.boolean(),
    }),
  ),
})

export type TermTransportParticipant = z.infer<
  typeof termParticipantsSchema
>["participants"][number]

const applicationTransportSchema = z.object({
  participantName: z.string(),
  eventName: z.string(),
  terms: z.array(
    termSchema.extend({
      status: z.string(),
      selectedTransportId: z.string().nullable(),
      /** The term is not over, so the transport can still be chosen (D-192). */
      isEditable: z.boolean(),
      options: z.array(optionSchema),
    }),
  ),
})

const stayChangeSchema = z.object({
  applicationId: z.string(),
  name: z.string(),
  kind: z.enum(["ARRIVAL", "DEPARTURE"]),
  /** Prague wall time, regardless of the organizer's browser time zone. */
  at: z.iso.datetime({ local: true, precision: -1 }),
})

export type ApplicationTransport = z.infer<typeof applicationTransportSchema>

export type StayChange = z.infer<typeof stayChangeSchema>

export type AbsentParticipant = z.infer<typeof participantsSchema>["absent"][number]
export type TransportSummary = z.infer<typeof summarySchema>
export type TransportOption = z.infer<typeof optionSchema>
export type TermTransport = z.infer<typeof eventTransportSchema>["terms"][number]
export type TransportParticipants = z.infer<typeof participantsSchema>
export type TransportParticipant = z.infer<typeof participantsSchema>["participants"][number]
export type TransportKind = z.infer<typeof kindSchema>
export type TransportInput = {
  name?: string
  departurePlace?: string
  departureAt?: string
  instructions?: string
  capacity?: number | null
}

const base = (eventId: string) => `organizer/events/${encodeURIComponent(eventId)}/transport`
/** The participant chooses for themselves, the organizer for the participant (D-191): one shape. */
export type TransportRole = "participant" | "organizer"
const ofApplication = (applicationId: string, writer: TransportRole = "participant") =>
  `${writer}/applications/${encodeURIComponent(applicationId)}/transport`

export const assignTransportKey = (eventId: string) =>
  [...transportKeys.event(eventId), "assign"] as const

export const transportKeys = {
  event: (eventId: string) => [...eventKeys.detail(eventId), "transport"] as const,
  participants: (eventId: string, id: string, isForPrint: boolean) =>
    [...transportKeys.event(eventId), id, "participants", isForPrint] as const,
  stayChanges: (eventId: string, termId: string) =>
    [...transportKeys.event(eventId), "stay-changes", termId] as const,
  termParticipants: (eventId: string, termId: string) =>
    [...transportKeys.event(eventId), "term-participants", termId] as const,
  assignmentPreview: (
    eventId: string,
    termId: string,
    applicationIds: string[],
    transportId: string,
  ) =>
    [
      ...transportKeys.termParticipants(eventId, termId),
      "assignment-preview",
      transportId,
      applicationIds,
    ] as const,
  application: applicationKeys.transport,
}

export const eventTransportQueryOptions = (eventId: string) =>
  queryOptions({
    queryKey: transportKeys.event(eventId),
    // The overview card counts fresh `exceededBy`: a return here must not show the cached one first.
    gcTime: 0,
    queryFn: async ({ signal }) =>
      eventTransportSchema.parse(await api.get(base(eventId), { signal }).json()),
  })

const termParticipantsPath = (eventId: string, termId: string) =>
  `${base(eventId)}/terms/${encodeURIComponent(termId)}/participants`

export const termTransportParticipantsQueryOptions = (eventId: string, termId: string) =>
  queryOptions({
    queryKey: transportKeys.termParticipants(eventId, termId),
    queryFn: async ({ signal }) =>
      termParticipantsSchema.parse(
        await api.get(termParticipantsPath(eventId, termId), { signal }).json(),
      ),
  })

const assignmentPreviewSchema = z.object({
  replacedCount: z.number().int().nonnegative(),
  exceededBy: z.number().int().nonnegative(),
})

export const transportAssignmentPreviewQueryOptions = (
  eventId: string,
  termId: string,
  applicationIds: string[],
  transportId: string,
) =>
  queryOptions({
    queryKey: transportKeys.assignmentPreview(eventId, termId, applicationIds, transportId),
    enabled: transportId !== "" && applicationIds.length > 0,
    queryFn: async ({ signal }) =>
      assignmentPreviewSchema.parse(
        await api
          .post(`${termParticipantsPath(eventId, termId)}/assignment-preview`, {
            json: { applicationIds, transportId },
            signal,
          })
          .json(),
      ),
  })

export async function assignTermTransport(
  eventId: string,
  termId: string,
  applicationIds: string[],
  transportId: string,
): Promise<void> {
  await api.put(termParticipantsPath(eventId, termId), { json: { applicationIds, transportId } })
}

export const stayChangesQueryOptions = (eventId: string, termId: string) =>
  queryOptions({
    queryKey: transportKeys.stayChanges(eventId, termId),
    queryFn: async ({ signal }) =>
      stayChangeSchema
        .array()
        .parse(
          await api
            .get(`${base(eventId)}/terms/${encodeURIComponent(termId)}/stay-changes`, { signal })
            .json(),
        ),
  })

export const transportParticipantsQueryOptions = (
  eventId: string,
  id: string,
  isForPrint = false,
) =>
  queryOptions({
    queryKey: transportKeys.participants(eventId, id, isForPrint),
    queryFn: async () =>
      participantsSchema.parse(
        await api
          .get(`${base(eventId)}/${encodeURIComponent(id)}/participants`, {
            searchParams: isForPrint ? { forPrint: true } : undefined,
          })
          .json(),
      ),
  })

export const applicationTransportQueryOptions = (
  applicationId: string,
  writer: TransportRole = "participant",
) =>
  queryOptions({
    queryKey: transportKeys.application(applicationId, writer),
    queryFn: async ({ signal }) =>
      applicationTransportSchema.parse(
        await api.get(ofApplication(applicationId, writer), { signal }).json(),
      ),
  })

/** A new transport goes to a term, with a kind; neither changes for an existing one. */
export async function saveTransport(
  eventId: string,
  input: TransportInput,
  target: { termId: string; kind: TransportKind } | { id: string },
): Promise<void> {
  if ("id" in target) {
    await api.put(`${base(eventId)}/${encodeURIComponent(target.id)}`, { json: input })
  } else {
    await api.post(base(eventId), { json: { ...input, ...target } })
  }
}

/** Participants who chose it are left with no transport chosen. */
export async function deleteTransport(
  eventId: string,
  id: string,
  isConfirmed: boolean,
): Promise<void> {
  await api.delete(`${base(eventId)}/${encodeURIComponent(id)}`, {
    searchParams: { confirmed: isConfirmed },
  })
}

export async function chooseTransport(
  applicationId: string,
  termId: string,
  transportId: string,
  writer: TransportRole = "participant",
): Promise<void> {
  await api.put(ofApplication(applicationId, writer), { json: { termId, transportId } })
}
