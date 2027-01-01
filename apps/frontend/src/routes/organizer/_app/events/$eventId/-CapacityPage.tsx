import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { Seo } from "@/components/atoms/Seo"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { SectionHeader } from "@/components/molecules/SectionHeader"

import { occupancyQueryOptions } from "@/features/event-overview/api/occupancy"
import { TermDetail } from "@/features/event-overview/components/Capacity/TermDetail"
import { TermList } from "@/features/event-overview/components/Capacity/TermList"
import { UnfinishedEvent } from "@/features/event-overview/components/UnfinishedEvent"

/**
 * Capacity of an event: the list of all terms (women / men side by side in
 * gendered rooms, one bar in shared rooms) and, with `termId`, the detail of
 * one term. The link of a term covers its whole row.
 */
// Figma (Design system v2): Kapacita · tabulka termínů · nad kapacitou · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28383-95062 (360 px: 28383-95369)
// Figma v2: Kapacita · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=18770-24198 (mobile 18770-24345).
export function CapacityPage({ eventId, termId }: { eventId: string; termId?: string }) {
  const { t } = useTranslation("eventOverview")
  const query = useQuery(occupancyQueryOptions(eventId))
  const occupancy = query.data
  const selected = occupancy?.terms.find((term) => term.id === termId)

  return (
    <div className="flex flex-col gap-6">
      <Seo title={t("capacity.title")} />
      <SectionHeader
        isTitleHidden
        title={t("capacity.title")}
      />
      {query.isError ? (
        <ErrorState
          title={t("capacity.loadFailed")}
          error={query.error}
          onRetry={() => {
            void query.refetch()
          }}
        />
      ) : !occupancy ? (
        <LoadingState />
      ) : occupancy.terms.length === 0 || occupancy.terms.every((term) => term.roomCount === 0) ? (
        <UnfinishedEvent
          eventId={eventId}
          hasTerms={occupancy.terms.length > 0}
          hasRooms={occupancy.terms.some((term) => term.roomCount > 0)}
        />
      ) : selected ? (
        <TermDetail
          eventId={eventId}
          term={selected}
        />
      ) : (
        <TermList
          eventId={eventId}
          terms={occupancy.terms}
        />
      )}
    </div>
  )
}
