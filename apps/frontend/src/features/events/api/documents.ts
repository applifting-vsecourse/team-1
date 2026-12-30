import { queryOptions } from "@tanstack/react-query"
import { z } from "zod"

import { api } from "@/lib/api-client"
import { documentKeys } from "@/lib/queryKeys"

const documentSchema = z.object({
  id: z.string(),
  name: z.string(),
  /** `yyyy-MM-dd`; `null` = no deadline. */
  dueDate: z.string().nullable(),
  hasForm: z.boolean(),
  formFileName: z.string().nullable(),
  acceptsUpload: z.boolean(),
  uploadedCount: z.number().int(),
})
export type EventDocument = z.infer<typeof documentSchema>

export type DocumentInput = {
  name: string
  dueDate: string | null
  acceptsUpload: boolean
  removeForm?: boolean
}

const basePath = (eventId: string) => `organizer/events/${encodeURIComponent(eventId)}/documents`

/** `GET /api/organizer/events/:eventId/documents`. */
export const eventDocumentsQueryOptions = (eventId: string) =>
  queryOptions({
    queryKey: documentKeys.event(eventId),
    queryFn: async ({ signal }) =>
      z.array(documentSchema).parse(await api.get(basePath(eventId), { signal }).json()),
  })

const TRANSFER_TIMEOUT_MS = 120_000

/**
 * Adds (`documentId` null) or changes a document. With a form the data travel as JSON in the
 * field `payload` of a multipart request, without one as plain JSON.
 */
export async function saveEventDocument(
  eventId: string,
  documentId: string | null,
  input: DocumentInput,
  form: File | null,
): Promise<void> {
  const path = documentId
    ? `${basePath(eventId)}/${encodeURIComponent(documentId)}`
    : basePath(eventId)
  const method = documentId ? "put" : "post"
  if (!form) {
    await api[method](path, { json: input })
    return
  }
  const body = new FormData()
  body.set("payload", JSON.stringify(input))
  body.set("form", form, form.name)
  await api[method](path, { body, timeout: TRANSFER_TIMEOUT_MS })
}

/** `DELETE /api/organizer/events/:eventId/documents/:documentId`: takes the paper marks and uploaded files with it. */
export async function deleteEventDocument(eventId: string, documentId: string): Promise<void> {
  await api.delete(`${basePath(eventId)}/${encodeURIComponent(documentId)}`)
}
