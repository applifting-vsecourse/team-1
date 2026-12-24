import { termDates, termName } from "@/lib/term-label"

import type { TeamTerm } from "@/features/team/api/team"

export function TermCell({ term }: { term: TeamTerm }) {
  return (
    <div className="flex min-h-10 flex-col justify-center">
      <span>{termName(term) ?? termDates(term)}</span>
      {termName(term) ? (
        <span className="text-sm text-muted-foreground">{termDates(term)}</span>
      ) : null}
    </div>
  )
}
