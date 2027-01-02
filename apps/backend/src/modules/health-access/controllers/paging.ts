import { AppException } from "@/shared/errors/app.exception"
import { HttpStatus } from "@nestjs/common"

/** The page and `upTo` query of an access log, checked the same for every owner of the records. */
export function parsePaging(
  page: number | undefined,
  upTo: unknown,
): { page: number; upTo?: string } {
  // Express parses a repeated parameter into an array, whatever the type says.
  if (upTo !== undefined && typeof upTo !== "string") {
    throw new AppException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED")
  }
  // The upper bound keeps an absurd number from overflowing the database offset.
  return { page: Math.min(Math.max(page ?? 1, 1), 100_000), upTo }
}
