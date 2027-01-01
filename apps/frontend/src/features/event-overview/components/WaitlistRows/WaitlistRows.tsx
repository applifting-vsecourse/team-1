import { useState } from "react"

import { Card } from "@/components/ui/card"
import { useApplicationListLink } from "@/lib/application-detail-link"

import type { ListedApplication } from "@/features/event-overview/api/applications"
import type { TermOccupancy } from "@/features/event-overview/api/occupancy"
import { ConfirmSubstituteDialog } from "@/features/event-overview/components/ConfirmSubstituteDialog"
import {
  useWaitlistOffers,
  type WaitlistOffer,
} from "@/features/event-overview/components/WaitlistRows/hooks/useWaitlistOffers"
import { WaitlistRow } from "@/features/event-overview/components/WaitlistRows/WaitlistRow"
import type { ApplicationsSearch } from "@/features/event-overview/lib/applications-search"
import type { SubstituteTaken } from "@/features/event-overview/lib/substitutes"

// Figma (Design system v2): Náhradníci · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28045-17417 (360 px: 28045-17768)
export function WaitlistRows({
  eventId,
  rows,
  terms,
  filters,
  onConfirmed,
  onTaken,
}: {
  eventId: string
  rows: ListedApplication[]
  terms: TermOccupancy[]
  filters: ApplicationsSearch
  onConfirmed: () => void
  onTaken: (taken: SubstituteTaken) => void
}) {
  const detailLink = useApplicationListLink(eventId, "substitutes", "terms")
  const offers = useWaitlistOffers(eventId, terms, filters.term)
  const [chosen, setChosen] = useState<WaitlistOffer | null>(null)

  return (
    <>
      <Card
        role="list"
        className="gap-0 divide-y overflow-hidden p-0"
      >
        {rows.map((row) => (
          <WaitlistRow
            key={row.id}
            row={row}
            termId={filters.term}
            offers={offers.get(row.id) ?? []}
            link={detailLink(row.id)}
            onConfirm={setChosen}
          />
        ))}
      </Card>
      {chosen && (
        <ConfirmSubstituteDialog
          {...chosen}
          eventId={eventId}
          onClose={() => setChosen(null)}
          onConfirmed={() => {
            setChosen(null)
            onConfirmed()
          }}
          onTaken={(taken) => {
            setChosen(null)
            onTaken(taken)
          }}
        />
      )}
    </>
  )
}
