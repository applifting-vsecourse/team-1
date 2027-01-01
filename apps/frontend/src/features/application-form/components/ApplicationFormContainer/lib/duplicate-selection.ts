import { z } from "zod"

import { apiErrorCode, HTTPError } from "@/lib/api-client"

// Error parameters are strings in both the API contract and the translation layer.
const duplicateSelection = z.object({
  params: z.object({
    participantIndex: z.string().regex(/^\d+$/).transform(Number),
    termId: z.string(),
    term: z.string(),
  }),
})

/**
 * The conflict of a submission refused as a duplicate, `undefined` for any other failure.
 * `duplicate` is `null` when the server did not say which selection it was.
 */
export function submissionConflict(error: unknown) {
  if (apiErrorCode(error) !== "APPLICATION_DUPLICATE" || !(error instanceof HTTPError)) return
  const result = duplicateSelection.safeParse(error.data)
  return { duplicate: result.success ? result.data.params : null }
}
