import type { FieldErrors } from "react-hook-form"

/** How many fields carry an error: every leaf of the error tree with a message. */
export function countErrors(errors: FieldErrors | undefined): number {
  if (!errors) return 0
  return Object.values(errors).reduce<number>((sum, error) => {
    if (!error || typeof error !== "object") return sum
    if ("message" in error && typeof error.message === "string") return sum + 1
    return sum + countErrors(error as FieldErrors)
  }, 0)
}
