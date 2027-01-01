import { useTranslation } from "react-i18next"

import { TermLabel } from "@/components/molecules/TermLabel"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { formatCzk } from "@/lib/money"

import type { ApplicationCandidate } from "@/features/event-overview/api/bankStatements"
import { choiceOf } from "@/features/event-overview/lib/assignment"

/** The DESIGN.md tone of each term status. */
const STATUS_TONE = {
  TO_EVALUATE: "neutral",
  CONFIRMED: "positive",
  WAITLISTED: "waitlist",
  CANCELLED: "inactive",
  ARCHIVED: "neutral",
} as const

/** The terms of the found applications; one of them is chosen for the payment. */
export function TransactionCandidates({
  transactionId,
  candidates,
  selected,
  onSelect,
}: {
  transactionId: string
  candidates: ApplicationCandidate[]
  selected: string | null
  onSelect: (choice: string) => void
}) {
  const { t } = useTranslation("eventOverview")
  return (
    <RadioGroup
      value={selected ?? ""}
      onValueChange={onSelect}
      aria-label={t("bankStatement.unmatchedList.searchLabel")}
    >
      {candidates.map((candidate) => (
        <div
          key={candidate.id}
          className="flex flex-col gap-2"
        >
          <p className="font-medium">
            {candidate.firstName} {candidate.lastName} · #{candidate.number}
          </p>
          {candidate.terms.map((term) => {
            const id = `assign-${transactionId}-${candidate.id}-${term.termId}`
            const isSelected = choiceOf(candidate.id, term.termId) === selected
            return (
              <div
                key={term.termId}
                className={`flex items-center gap-3 rounded-lg px-3 py-2 ${isSelected ? "bg-accent" : ""}`}
              >
                <RadioGroupItem
                  id={id}
                  value={choiceOf(candidate.id, term.termId)}
                />
                <Label
                  htmlFor={id}
                  className="flex flex-1 flex-wrap items-center gap-x-3 gap-y-1 font-normal"
                >
                  <TermLabel term={term} />
                  <Badge variant={STATUS_TONE[term.status]}>
                    {t(`termStatus.state.${term.status}`)}
                  </Badge>
                  {term.owedCzk > 0 ? (
                    <span className="text-sm text-muted-foreground">
                      {t("bankStatement.unmatchedList.owed", {
                        amount: formatCzk(term.owedCzk),
                      })}
                    </span>
                  ) : null}
                </Label>
              </div>
            )
          })}
        </div>
      ))}
    </RadioGroup>
  )
}
