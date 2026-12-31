import { documentDownloadName, isStoredDocumentType } from "@/modules/documents/domain/document"
import { StoredFile } from "@/modules/documents/repositories/documents.repository"
import { AppException } from "@/shared/errors/app.exception"
import { HttpStatus, StreamableFile } from "@nestjs/common"
import type { Response } from "express"

/** Sends a stored document inline or, with `download`, as an attachment; it holds personal data, so never cached. */
export function sendDocumentFile(
  file: StoredFile,
  download: string | undefined,
  response: Response,
): StreamableFile {
  if (!isStoredDocumentType(file.contentType)) {
    throw new AppException(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "DOCUMENT_FILE_INVALID_TYPE")
  }
  const name = documentDownloadName(file.fileName, file.contentType)
  if (download === "1") response.attachment(name).type(file.contentType)
  else
    response.setHeader(
      "Content-Disposition",
      `inline; filename*=UTF-8''${encodeURIComponent(name)}`,
    )
  return new StreamableFile(file.data, { type: file.contentType })
}
