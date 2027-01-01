import { queryOptions } from "@tanstack/react-query"

import { api } from "@/lib/api-client"
import {
  documentStatesSchema,
  documentUploadBody,
  fileNameOf,
  type FetchedFile,
} from "@/lib/documents"
import { documentKeys } from "@/lib/queryKeys"

const basePath = (applicationId: string) =>
  `participant/applications/${encodeURIComponent(applicationId)}/documents`

/** `GET /api/participant/applications/:id/documents`: every document of the event and what this application handed in. */
export const documentsQueryOptions = (applicationId: string, isEnabled: boolean) =>
  queryOptions({
    queryKey: documentKeys.application(applicationId, "participant"),
    enabled: isEnabled,
    queryFn: async ({ signal }) =>
      documentStatesSchema.parse(await api.get(basePath(applicationId), { signal }).json()),
  })

const TRANSFER_TIMEOUT_MS = 120_000

export const uploadDocument = (applicationId: string, documentId: string, file: File) =>
  api.put(`${basePath(applicationId)}/${encodeURIComponent(documentId)}/file`, {
    body: documentUploadBody(file),
    timeout: TRANSFER_TIMEOUT_MS,
  })

export const removeDocument = (applicationId: string, documentId: string) =>
  api.delete(`${basePath(applicationId)}/${encodeURIComponent(documentId)}/file`)

async function fetchFile(path: string, fallback: string): Promise<FetchedFile> {
  const response = await api.get(path, { timeout: TRANSFER_TIMEOUT_MS })
  return { blob: await response.blob(), fileName: fileNameOf(response, fallback) }
}

export const fetchDocumentForm = (applicationId: string, documentId: string) =>
  fetchFile(
    `${basePath(applicationId)}/${encodeURIComponent(documentId)}/form?download=1`,
    "form.pdf",
  )

export const fetchUploadedDocument = (applicationId: string, documentId: string) =>
  fetchFile(`${basePath(applicationId)}/${encodeURIComponent(documentId)}/file`, "document.pdf")
