import { cleanFileName, detectPhotoType } from "@/modules/events/domain/public-page"
import { AppException } from "@/shared/errors/app.exception"
import { HttpStatus } from "@nestjs/common"

export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024
export const MAX_DOCUMENT_NAME_LENGTH = 100
export const MAX_RETURN_REASON_LENGTH = 1000

export type DocumentUploadStatus = "PENDING_REVIEW" | "RETURNED" | "ACCEPTED"

/** `image/heic` is only what an upload arrives as: it is converted to JPEG before it is stored. */
export type DocumentFileType = "application/pdf" | "image/jpeg" | "image/png" | "image/heic"
export type StoredDocumentType = Exclude<DocumentFileType, "image/heic">

const extensions: Record<StoredDocumentType, string> = {
  "application/pdf": ".pdf",
  "image/jpeg": ".jpg",
  "image/png": ".png",
}

export type UploadedDocumentFile = { buffer: Buffer; mimetype: string; originalname: string }
export type CheckedDocumentFile = {
  fileName: string
  contentType: DocumentFileType
  data: Uint8Array<ArrayBuffer>
}

const PDF_SIGNATURE = Buffer.from("%PDF-")
/** Brands of the HEIF container that iPhones write (`ftyp` box at byte 4). */
const HEIC_BRANDS = ["heic", "heix", "heim", "heis", "hevc", "hevx", "mif1", "msf1"]

function isHeic(data: Uint8Array): boolean {
  if (data.length < 12) return false
  const buffer = Buffer.from(data.subarray(0, 12))
  return (
    buffer.toString("latin1", 4, 8) === "ftyp" &&
    HEIC_BRANDS.includes(buffer.toString("latin1", 8, 12))
  )
}

/** The type the bytes really are, whatever the client claims; `null` for anything we do not take. */
export function detectDocumentType(data: Uint8Array): DocumentFileType | null {
  if (Buffer.from(data.subarray(0, PDF_SIGNATURE.length)).equals(PDF_SIGNATURE)) {
    return "application/pdf"
  }
  if (isHeic(data)) return "image/heic"
  return detectPhotoType(data)
}

/** `FORM` is the PDF the organizer attaches; `UPLOAD` is what a participant sends in. */
export type DocumentFileKind = "FORM" | "UPLOAD"

/**
 * A file passes when its bytes are one of the accepted types (the declared type is not trusted but
 * must not contradict them) and it is no bigger than 10 MB.
 */
export function checkDocumentFile(
  file: UploadedDocumentFile,
  kind: DocumentFileKind,
): CheckedDocumentFile {
  // Busboy decodes multipart filenames using Latin-1. Browsers send UTF-8 filenames.
  const name = Buffer.from(file.originalname, "latin1").toString("utf8")
  const fileName = cleanFileName(name, "application/pdf")
  if (file.buffer.byteLength > MAX_DOCUMENT_BYTES) {
    throw new AppException(HttpStatus.BAD_REQUEST, "DOCUMENT_FILE_TOO_LARGE", undefined, {
      fileName,
    })
  }
  const contentType = detectDocumentType(file.buffer)
  const accepted = kind === "FORM" ? contentType === "application/pdf" : contentType !== null
  // A phone sometimes sends HEIC as `application/octet-stream` or `image/heif`.
  const declared = file.mimetype === "image/heif" ? "image/heic" : file.mimetype
  const contradicts =
    contentType !== null &&
    declared !== contentType &&
    !(contentType === "image/heic" && declared === "application/octet-stream")
  if (!accepted || contradicts) {
    throw new AppException(
      HttpStatus.BAD_REQUEST,
      kind === "FORM" ? "DOCUMENT_FORM_INVALID_TYPE" : "DOCUMENT_FILE_INVALID_TYPE",
      undefined,
      { fileName },
    )
  }
  return { fileName, contentType: contentType!, data: Uint8Array.from(file.buffer) }
}

/** The name a file is downloaded under: its stem and the extension of what it really is. */
export function documentDownloadName(raw: string, contentType: StoredDocumentType): string {
  const extension = extensions[contentType]
  const stem = raw.replace(/\.[^.]*$/, "").trim()
  return `${Array.from(stem || "document")
    .slice(0, 100 - extension.length)
    .join("")}${extension}`
}

export const isStoredDocumentType = (value: string): value is StoredDocumentType =>
  Object.prototype.hasOwnProperty.call(extensions, value)

export type DocumentInput = {
  name: string
  /** `yyyy-MM-dd`; `null` = no deadline. */
  dueDate: string | null
  acceptsUpload: boolean
}

/** A calendar date as `yyyy-MM-dd`, no later than the year 2100 and one that exists. */
export function isValidDueDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export function normalizeDocumentInput(raw: {
  name?: string
  dueDate?: string | null
  acceptsUpload?: boolean
}): DocumentInput | null {
  const name = raw.name?.trim() ?? ""
  if (name.length === 0 || Array.from(name).length > MAX_DOCUMENT_NAME_LENGTH) return null
  const dueDate = raw.dueDate ? raw.dueDate : null
  if (dueDate !== null && !isValidDueDate(dueDate)) return null
  return { name, dueDate, acceptsUpload: raw.acceptsUpload === true }
}

/** What the organizer hands in with a form: nothing, the form or a request to drop it. */
export type FormChange =
  { kind: "KEEP" } | { kind: "REMOVE" } | { kind: "SET"; file: CheckedDocumentFile }

/**
 * How far one application is with one document. Paper or an accepted file settles it; a file
 * that waits or was returned does not, the organizer still has something to do.
 */
export type DocumentProgress = "HANDED_IN" | "PENDING_REVIEW" | "RETURNED" | "MISSING"

export function documentProgress(handIn: {
  paperSubmittedAt: Date | null
  status: DocumentUploadStatus | null
}): DocumentProgress {
  if (handIn.paperSubmittedAt !== null || handIn.status === "ACCEPTED") return "HANDED_IN"
  if (handIn.status === "PENDING_REVIEW") return "PENDING_REVIEW"
  if (handIn.status === "RETURNED") return "RETURNED"
  return "MISSING"
}

/**
 * The deadline is informational (D-394): nothing is blocked after it, a document that is still
 * not handed in is then "po termínu". Without a deadline it never is.
 */
export function isOverdue(dueDate: Date | null, progress: DocumentProgress, today: Date): boolean {
  return dueDate !== null && progress !== "HANDED_IN" && dueDate.getTime() < today.getTime()
}

/** Documents are only asked of confirmed applications, not of those still to evaluate or waitlisted. */
export const DOCUMENT_TERM_STATUSES = ["CONFIRMED"] as const

/** The application has a confirmed term that is still on, so it owes the event's documents. */
export function owesDocuments(terms: { status: string; cancelledAt: Date | null }[]): boolean {
  return terms.some(
    ({ status, cancelledAt }) =>
      cancelledAt === null && (DOCUMENT_TERM_STATUSES as readonly string[]).includes(status),
  )
}

type HandIn = {
  eventDocumentId: string
  paperSubmittedAt: Date | null
  status: DocumentUploadStatus | null
}

const isHandedIn = (documentId: string, handIns: HandIn[]): boolean => {
  const handIn = handIns.find(({ eventDocumentId }) => eventDocumentId === documentId)
  return (
    documentProgress({
      paperSubmittedAt: handIn?.paperSubmittedAt ?? null,
      status: handIn?.status ?? null,
    }) === "HANDED_IN"
  )
}

/** How many of the event's documents the application still owes; zero when it owes none at all. */
export function missingDocumentCount(
  documentIds: string[],
  handIns: HandIn[],
  owes: boolean,
): number {
  return owes ? documentIds.filter((id) => !isHandedIn(id, handIns)).length : 0
}

/**
 * The earliest deadline among documents somebody still owes, passed or not; `null` when none of
 * them has a deadline. A document everyone handed in does not count.
 */
export function nearestOwedDue(
  documents: { id: string; dueDate: Date | null }[],
  owing: HandIn[][],
): Date | null {
  const due = documents
    .filter(
      ({ dueDate, id }) => dueDate !== null && owing.some((handIns) => !isHandedIn(id, handIns)),
    )
    .map(({ dueDate }) => dueDate as Date)
  return due.length === 0 ? null : new Date(Math.min(...due.map((date) => date.getTime())))
}

/** The participant may send a file in: the document takes uploads and no decision was made yet. */
export function canUpload(
  document: { acceptsUpload: boolean },
  status: DocumentUploadStatus | null,
): boolean {
  return document.acceptsUpload && status !== "ACCEPTED"
}

/** The file waits for a decision, so the participant may still take it back (D-394). */
export const canRemoveUpload = (status: DocumentUploadStatus | null): boolean =>
  status === "PENDING_REVIEW"

/** "Nahrává se online" stays on while a file exists, so no file is left without a way to decide it. */
export function canStopAcceptingUploads(uploadedCount: number): boolean {
  return uploadedCount === 0
}

/** Prague calendar day of a stored date, `yyyy-MM-dd`. */
export const isoDay = (date: Date): string => date.toISOString().slice(0, 10)

export type DocumentState = {
  id: string
  name: string
  dueDate: string | null
  hasForm: boolean
  formFileName: string | null
  acceptsUpload: boolean
  paperSubmittedAt: Date | null
  /** Who recorded the paper; `null` when not recorded or the account is gone. */
  paperSubmittedBy: string | null
  upload: {
    fileName: string
    contentType: StoredDocumentType
    uploadedAt: Date
    status: DocumentUploadStatus
    /** Only in the application, never in an e-mail. */
    returnReason: string | null
    decidedAt: Date | null
  } | null
  progress: DocumentProgress
  isOverdue: boolean
}
