import type { PublicPageInput } from "@/features/events/api/events"
import type { PublicPageErrors } from "@/features/events/components/PublicPageForm/lib/public-page"

/** What every section of the form edits: the typed values and what is wrong with them. */
export type PublicPageSectionProps = {
  values: PublicPageInput
  errors: PublicPageErrors
  onChange: (patch: Partial<PublicPageInput>) => void
}
