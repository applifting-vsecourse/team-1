import type { ApplicationTransport } from "@/features/transport/api/transport"

/** The choices (term id → transport id) that are still among the options of their term. */
export function keepOfferedChoices(
  choices: Record<string, string>,
  terms: ApplicationTransport["terms"],
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(choices).filter(([termId, id]) =>
      terms.some(
        (term) => term.termId === termId && term.options.some((option) => option.id === id),
      ),
    ),
  )
}
