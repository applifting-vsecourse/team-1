import type { FieldError } from "react-hook-form"

import type { PublicTerm } from "@/features/application-form/api/publicEvent"

/** A duplicate refused by the server marks only its own term; other errors mark every term. */
export const isTermInvalid = (
  fieldState: { invalid: boolean; error?: FieldError },
  termId: string,
): boolean =>
  fieldState.invalid &&
  (fieldState.error?.type !== "duplicate" || fieldState.error.types?.termId === termId)

/** Folded-away terms that the applicant ticked, or that carry an error, open the list. */
export function foldTerms({
  terms,
  visibleCount,
  isExpanded,
  needsAttention,
}: {
  terms: PublicTerm[]
  visibleCount: number
  isExpanded: boolean
  needsAttention: (termId: string) => boolean
}) {
  const hiddenTerms = terms.slice(visibleCount)
  const isForcedOpen = hiddenTerms.some((term) => needsAttention(term.id))
  const isFolded = hiddenTerms.length > 0 && !isExpanded && !isForcedOpen
  const shownTerms = isFolded ? terms.slice(0, visibleCount) : terms
  return { isForcedOpen, isFolded, shownTerms }
}
