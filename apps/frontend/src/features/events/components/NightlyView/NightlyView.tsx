import { useTranslation } from "react-i18next"

import { EmptyState } from "@/components/molecules/EmptyState"
import { termDatesLine } from "@/lib/term-label"

import type { AccommodationTerm } from "@/features/events/lib/accommodation-term"

import { NightlyOccupancyPanel } from "./NightlyOccupancyPanel"

/** Occupancy by night of an ongoing or upcoming term, or a note that there is none. */
export function NightlyView({
  eventId,
  term,
  onShowAssignment,
}: {
  eventId: string
  term: AccommodationTerm | undefined
  onShowAssignment: () => void
}) {
  const { t } = useTranslation("events")
  return term ? (
    <NightlyOccupancyPanel
      eventId={eventId}
      termId={term.id}
      termLabel={termDatesLine(term)}
      hasNights={term.startsOn < term.endsOn}
      onShowAssignment={onShowAssignment}
    />
  ) : (
    <EmptyState
      className="px-6 pt-12 pb-6 lg:pt-29 print:hidden"
      title={t("nightlyOccupancy.noCurrentTerms")}
    />
  )
}
