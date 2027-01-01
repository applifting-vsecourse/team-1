import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { formatDateRange } from "@/lib/date"

import type { TermOccupancy } from "@/features/event-overview/api/occupancy"
import { substitutesQueryOptions, type Substitute } from "@/features/event-overview/api/substitutes"
import { ConfirmSubstituteDialog } from "@/features/event-overview/components/ConfirmSubstituteDialog"
import { SubstituteGroup } from "@/features/event-overview/components/SubstitutesPanel/SubstituteGroup"
import { SubstituteProposalCard } from "@/features/event-overview/components/SubstitutesPanel/SubstituteProposalCard"
import { SubstitutesEmpty } from "@/features/event-overview/components/SubstitutesPanel/SubstitutesEmpty"
import { substituteQueues, type SubstituteTaken } from "@/features/event-overview/lib/substitutes"

// Shown above the waitlist of one term when a bed is free, in both evaluation modes: the
// automatic mode fills the beds an action freed, a bed a bigger capacity made is the organizer's.
// The list looks like the applications list (table, cards on mobile), without its filters.
// Figma (Design system v2): Obsazení uvolněných lůžek · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28356-40381 (360 px: 28356-40824)
export function SubstitutesPanel({
  eventId,
  term,
  onConfirmed,
  onTaken,
  hasWaitlistedParticipants = false,
}: {
  eventId: string
  term: TermOccupancy
  hasWaitlistedParticipants?: boolean
  onConfirmed: (applicationId: string) => void
  onTaken: (taken: SubstituteTaken) => void
}) {
  const { t } = useTranslation("eventOverview")
  const query = useQuery(substitutesQueryOptions(eventId, term.id))
  const [chosen, setChosen] = useState<Substitute | null>(null)
  const list = query.data
  if (!list) return null
  if (list.items.length === 0) {
    if (list.evaluationMode !== "MANUAL") return null
    const free = list.freeBeds
    const hasFreeBeds = free.MALE > 0 || free.FEMALE > 0
    if (!hasFreeBeds && !hasWaitlistedParticipants) return null
    return (
      <SubstitutesEmpty
        term={term}
        list={list}
      />
    )
  }
  const range = formatDateRange(term.startsOn, term.endsOn, { shouldShowYear: true })
  const proposals = list.items.filter((item) => item.isProposed)
  return (
    <>
      {proposals.map((proposal) => (
        <SubstituteProposalCard
          key={proposal.applicationId}
          eventId={eventId}
          term={term}
          list={list}
          substitute={proposal}
          onConfirmed={onConfirmed}
          onTaken={onTaken}
        />
      ))}
      <section
        aria-label={t("substitutes.list")}
        className="flex flex-col gap-6 rounded-lg border border-border-strong bg-card p-4 md:p-6 nested:border-border"
      >
        <h2 className="text-lg font-semibold">{t("substitutes.title")}</h2>
        {substituteQueues(list).map(({ kind, freeBeds, items }) => (
          <SubstituteGroup
            key={kind}
            eventId={eventId}
            title={t(`substitutes.group${kind}`)}
            freeBeds={t(`substitutes.free${kind}`, { count: freeBeds })}
            items={items}
            range={range}
            onChoose={setChosen}
          />
        ))}
        {chosen && (
          <ConfirmSubstituteDialog
            eventId={eventId}
            term={term}
            list={list}
            substitute={chosen}
            onClose={() => setChosen(null)}
            onConfirmed={(applicationId) => {
              setChosen(null)
              onConfirmed(applicationId)
            }}
            onTaken={(taken) => {
              setChosen(null)
              onTaken(taken)
            }}
          />
        )}
      </section>
    </>
  )
}
