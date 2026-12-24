import { createHash } from "node:crypto"
import { cleanFileName, detectPhotoType } from "@/modules/events/domain/public-page"
import { AppException } from "@/shared/errors/app.exception"
import { HttpStatus } from "@nestjs/common"

export const MAX_RECEIPT_UPLOADS = 10
export const MAX_RECEIPT_BYTES = 5 * 1024 * 1024

const receiptExtensions = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "application/pdf": ".pdf",
} as const

type ReceiptContentType = keyof typeof receiptExtensions

export function isReceiptContentType(value: string): value is ReceiptContentType {
  return Object.prototype.hasOwnProperty.call(receiptExtensions, value)
}

export function receiptDownloadName(raw: string, contentType: ReceiptContentType): string {
  const extension = receiptExtensions[contentType]
  const stem = cleanFileName(raw, contentType)
    .replace(/\.[^.]*$/, "")
    .trim()
  return `${
    Array.from(stem)
      .slice(0, 100 - extension.length)
      .join("") || "receipt"
  }${extension}`
}

const PDF_SIGNATURE = Buffer.from("%PDF-")

export type UploadedReceipt = { buffer: Buffer; mimetype: string; originalname: string }
export type ReceiptMetadata = { id: string; fileName: string; contentType: string }
export type ExpenseReceipt = Omit<ReceiptMetadata, "id"> & { data: Uint8Array<ArrayBuffer> }

export type ReceiptUploads = { receipt?: UploadedReceipt[]; receipts?: UploadedReceipt[] }
export type ReceiptChanges = {
  draftId?: string
  additions: (ExpenseReceipt & { id?: string })[]
  removeIds: string[]
  legacy: ExpenseReceipt | null | undefined
}

/** A retried create must still refer to the first expense if the organizer changes the form. */
export function expenseDraftId(organizationId: string, eventId: string, key: string): string {
  return createHash("sha256")
    .update(JSON.stringify([organizationId, eventId, key]))
    .digest("hex")
}

/** Bind each selection to its expense and bytes. Equal files picked twice have different keys. */
export function identifyUploads(
  changes: ReceiptChanges,
  keys: string[] | undefined,
  scope: string,
): ReceiptChanges {
  if (!keys) return changes
  if (keys.length !== changes.additions.length)
    throw new AppException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED")
  const additions = changes.additions.map((file, index) => {
    const digest = createHash("sha256")
      .update(JSON.stringify([scope, keys[index], file.fileName, file.contentType]))
      .update(file.data)
      .digest("hex")
    // Preserve existing create IDs. Only edits can discard a committed selection by key.
    return { ...file, id: changes.draftId ? digest : `${keys[index]}.${digest}` }
  })
  return { ...changes, additions }
}

/** Only a selection already committed on this expense can be skipped on retry. */
export function pendingReceiptChanges(
  changes: ReceiptChanges,
  storedIds: string[],
  discardedKeys: string[] = [],
): ReceiptChanges | null {
  const available = new Set(storedIds)
  if (changes.removeIds.some((id) => !available.has(id))) return null
  // Only resolve discarded selections against IDs read under this expense's lock.
  const discarded = new Set(discardedKeys)
  const committed = storedIds.filter((id) => id.includes(".") && discarded.has(id.split(".")[0]))
  return {
    ...changes,
    removeIds: [...new Set([...changes.removeIds, ...committed])],
    additions: changes.additions.filter((file) => !file.id || !available.has(file.id)),
  }
}

export function receiptChanges(
  files: ReceiptUploads | undefined,
  removeReceiptIds: string[] | undefined,
  removeReceipt: boolean | undefined,
): ReceiptChanges {
  const removeIds = [...new Set(removeReceiptIds)]
  const [legacy] = files?.receipt ?? []
  const uploads = files?.receipts ?? []
  if ((legacy || removeReceipt) && (uploads.length || removeIds.length))
    throw new AppException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED")
  return {
    additions: uploads.map(checkReceipt),
    removeIds,
    legacy: receiptChange(legacy, removeReceipt),
  }
}

/** Undefined keeps the existing receipt. Null removes it. */
export function receiptChange(
  file: UploadedReceipt | undefined,
  remove: boolean | undefined,
): ExpenseReceipt | null | undefined {
  if (!file) return remove ? null : undefined
  if (remove) throw new AppException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED")
  return checkReceipt(file)
}

function checkReceipt(file: UploadedReceipt): ExpenseReceipt {
  // Busboy decodes multipart filenames using Latin-1. Browsers send UTF-8 filenames.
  const name = Buffer.from(file.originalname, "latin1").toString("utf8")
  const declaredType = isReceiptContentType(file.mimetype) ? file.mimetype : "image/png"
  const fileName = cleanFileName(name, declaredType)
  if (file.buffer.byteLength > MAX_RECEIPT_BYTES)
    throw new AppException(HttpStatus.BAD_REQUEST, "COST_RECEIPT_TOO_LARGE", undefined, {
      fileName,
    })
  const contentType = file.buffer.subarray(0, PDF_SIGNATURE.length).equals(PDF_SIGNATURE)
    ? "application/pdf"
    : detectPhotoType(file.buffer)
  if (!contentType || contentType !== file.mimetype)
    throw new AppException(HttpStatus.BAD_REQUEST, "COST_RECEIPT_INVALID_TYPE", undefined, {
      fileName,
    })
  return { fileName, contentType, data: Uint8Array.from(file.buffer) }
}
