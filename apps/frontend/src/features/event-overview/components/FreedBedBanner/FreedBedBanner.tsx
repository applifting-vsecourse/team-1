import { useQuery } from "@tanstack/react-query"

import { substituteProposalsQueryOptions } from "@/features/event-overview/api/substitutes"
import { FreedBedTermBanner } from "@/features/event-overview/components/FreedBedBanner/FreedBedTermBanner"

/**
 * The organizer's notice in the event administration. A bed was freed or added in a term and
 * a substitute is proposed: one banner per term with the first substitute of each bed group and the
 * way to the substitutes of the term, where the proposal is confirmed in one step. Shown in both
 * evaluation modes; nothing is shown without a proposal. No bell, no e-mail.
 */
// No Figma frame: PM decision of 13. 11. 2026 (https://github.com/applifting-vsecourse/team-1/pull/470#issuecomment-6858495554); built from the kit's Alert.
export function FreedBedBanner({ eventId }: { eventId: string }) {
  const { data } = useQuery(substituteProposalsQueryOptions(eventId))
  if (!data || data.length === 0) return null
  const terms = Map.groupBy(data, (proposal) => proposal.termId)
  return (
    <>
      {[...terms.entries()].map(([termId, proposals]) => (
        <FreedBedTermBanner
          key={termId}
          eventId={eventId}
          proposals={proposals}
        />
      ))}
    </>
  )
}
