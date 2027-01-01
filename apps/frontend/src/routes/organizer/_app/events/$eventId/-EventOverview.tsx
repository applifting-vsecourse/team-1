import type { ReactNode } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { LoadingState } from "@/components/molecules/LoadingState"
import { useOnPragueDayChange } from "@/hooks/useOnPragueDayChange"

import { attentionQueryOptions } from "@/features/event-overview/api/attention"
import { occupancyQueryOptions } from "@/features/event-overview/api/occupancy"
import { AttentionCards } from "@/features/event-overview/components/AttentionCards/AttentionCards"
import { FreedBedBanner } from "@/features/event-overview/components/FreedBedBanner/FreedBedBanner"
import { TermsOccupancy } from "@/features/event-overview/components/TermsOccupancy"

/**
 * What needs the organizer's attention in an event: a card per kind of
 * work that links to the applications list filtered the same way the count was made, and the
 * occupancy of the terms. "Náhradníci k vyřešení" counts waitlisted applicants
 * the organizer can approve now: a free bed for them, in both evaluation modes (PO, 2026-11-07).
 */
// Figma v2: US-51 Co vyžaduje pozornost · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=20580-44169 (mobile 20580-44426).
export function EventOverview({
  eventId,
  isSetupIncomplete = false,
  setup,
}: {
  eventId: string
  isSetupIncomplete?: boolean
  /** Setup steps the event still needs before its link can be shared; shown above the cards. */
  setup?: ReactNode
}) {
  const { t } = useTranslation("eventOverview")
  const attention = useQuery({
    ...attentionQueryOptions(eventId),
    enabled: !isSetupIncomplete,
  })
  const occupancy = useQuery(occupancyQueryOptions(eventId))
  const client = useQueryClient()
  // A ride over capacity stops counting after the last day of its term.
  useOnPragueDayChange(async () => {
    const filters = { queryKey: attentionQueryOptions(eventId).queryKey }
    // A refetch joins a first load already on its way, which may carry yesterday's answer.
    await client.cancelQueries(filters)
    // Reset, not invalidate: yesterday's cards must not stay up until the answer arrives.
    await client.resetQueries(filters)
  })

  return (
    <div className="flex flex-col gap-4">
      {setup}
      <FreedBedBanner eventId={eventId} />
      {(!isSetupIncomplete && attention.isPending) || occupancy.isPending ? <LoadingState /> : null}
      {isSetupIncomplete ? (
        <p className="text-sm text-muted-foreground">{t("overview.setupIncomplete")}</p>
      ) : (
        <AttentionCards
          eventId={eventId}
          query={attention}
        />
      )}
      <TermsOccupancy
        eventId={eventId}
        query={occupancy}
        canOpenApplications={!isSetupIncomplete}
      />
    </div>
  )
}
