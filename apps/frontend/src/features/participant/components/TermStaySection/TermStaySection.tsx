import type { WriterRole } from "@/features/participant/api/applications"
import { TermStayCard } from "@/features/participant/components/TermStaySection/TermStayCard"
import type { StayTerm } from "@/features/participant/lib/stay"

/** The arrival and departure of every term that can still take them. */
export function TermStaySection({
  applicationId,
  terms,
  writer = "participant",
}: {
  applicationId: string
  terms: StayTerm[]
  writer?: WriterRole
}) {
  const withStay = terms.filter((term) => term.stay !== undefined)
  if (withStay.length === 0) return null
  return (
    <>
      {withStay.map((term) => (
        <TermStayCard
          key={term.termId}
          applicationId={applicationId}
          term={term}
          writer={writer}
        />
      ))}
    </>
  )
}
