import type { DocumentState } from "@/lib/documents"

/**
 * What the applicant can still do about a document, or `null` when nothing: send a file in when
 * the document takes uploads and none waits or was accepted (a returned one is sent again),
 * otherwise download the form to print. Paper-only documents without a form are the organizer's.
 */
export type DocumentTask = "UPLOAD" | "REUPLOAD" | "FORM"

export function documentTask(document: DocumentState): DocumentTask | null {
  if (document.progress === "HANDED_IN") return null
  if (document.acceptsUpload) {
    if (document.upload?.status === "PENDING_REVIEW") return null
    return document.upload?.status === "RETURNED" ? "REUPLOAD" : "UPLOAD"
  }
  return document.hasForm ? "FORM" : null
}

/** A document shown in „Logistika“: something was handed in or sent, so it has a state to read. */
export const isDocumentListed = (document: DocumentState): boolean =>
  document.paperSubmittedAt !== null || document.upload !== null
