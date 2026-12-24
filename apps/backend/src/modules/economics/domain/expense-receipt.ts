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
  additions: ExpenseReceipt[]
  removeIds: string[]
  legacy: ExpenseReceipt | null | undefined
}

/** One stale or foreign selection must not cause a partial change to the expense. */
export function canRemoveReceipts(requestedIds: string[], storedIds: string[]): boolean {
  const available = new Set(storedIds)
  return requestedIds.every((id) => available.has(id))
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
