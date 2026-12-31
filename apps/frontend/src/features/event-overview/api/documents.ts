import { queryOptions } from "@tanstack/react-query"

import { api } from "@/lib/api-client"
import { documentStatesSchema, fileNameOf, type FetchedFile } from "@/lib/documents"
import { documentKeys } from "@/lib/queryKeys"

const basePath = (applicationId: string) =>
  `organizer/applications/${encodeURIComponent(applicationId)}/documents`

const itemPath = (applicationId: string, documentId: string) =>
  `${basePath(applicationId)}/${encodeURIComponent(documentId)}`

/** `GET /api/organizer/applications/:id/documents`: every document of the event and what this application handed in. */
export const applicationDocumentsQueryOptions = (applicationId: string, isEnabled: boolean) =>
  queryOptions({
    queryKey: documentKeys.application(applicationId, "organizer"),
    enabled: isEnabled,
    queryFn: async ({ signal }) =>
      documentStatesSchema.parse(await api.get(basePath(applicationId), { signal }).json()),
  })

export const setDocumentPaper = (applicationId: string, documentId: string, isSubmitted: boolean) =>
  api.put(`${itemPath(applicationId, documentId)}/paper`, { json: { isSubmitted } })

export const acceptDocument = (applicationId: string, documentId: string) =>
  api.post(`${itemPath(applicationId, documentId)}/accept`)

export const returnDocument = (applicationId: string, documentId: string, reason: string) =>
  api.post(`${itemPath(applicationId, documentId)}/return`, { json: { reason } })

/** Opening the file is logged on the server as access to health data. */
export async function fetchApplicationDocumentFile(
  applicationId: string,
  documentId: string,
): Promise<FetchedFile> {
  const response = await api.get(`${itemPath(applicationId, documentId)}/file`, {
    timeout: 120_000,
  })
  return { blob: await response.blob(), fileName: fileNameOf(response, "document.pdf") }
}

/** The organizer deletes the uploaded file in any state; the document is then outstanding again. */
export const deleteApplicationDocumentFile = (applicationId: string, documentId: string) =>
  api.delete(`${itemPath(applicationId, documentId)}/file`)
