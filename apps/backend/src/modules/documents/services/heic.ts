import { AppException } from "@/shared/errors/app.exception"
import { HttpStatus } from "@nestjs/common"
import convert from "heic-convert"

/**
 * A photo from an iPhone arrives as HEIC, which a browser cannot show, so the organizer would not
 * open it. It is stored as JPEG instead (D-394); a file that only claims to be HEIC is refused.
 */
export async function heicToJpeg(
  data: Uint8Array,
  fileName: string,
): Promise<Uint8Array<ArrayBuffer>> {
  try {
    const jpeg = await convert({ buffer: data, format: "JPEG", quality: 0.9 })
    return Uint8Array.from(Buffer.from(jpeg))
  } catch {
    throw new AppException(HttpStatus.BAD_REQUEST, "DOCUMENT_FILE_INVALID_TYPE", undefined, {
      fileName,
    })
  }
}

/** `IMG_001.HEIC` → `IMG_001.jpg`. */
export const jpegName = (fileName: string): string => `${fileName.replace(/\.[^.]*$/, "")}.jpg`
