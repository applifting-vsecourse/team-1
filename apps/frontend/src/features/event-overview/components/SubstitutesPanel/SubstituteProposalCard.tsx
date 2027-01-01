import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Alert, AlertDescription } from "@/components/ui/alert"

import type { Substitute, SubstituteList } from "@/features/event-overview/api/substitutes"
import { useConfirmSubstitute } from "@/features/event-overview/hooks/useConfirmSubstitute"
import type { SubstituteTaken, SubstituteTerm } from "@/features/event-overview/lib/substitutes"

// A freed bed and the first substitute of its bed group, confirmed in one step. The
// list below it stays for confirming someone else.
export function SubstituteProposalCard({
  eventId,
  term,
  list,
  substitute,
  onConfirmed,
  onTaken,
}: {
  eventId: string
  term: SubstituteTerm
  list: SubstituteList
  substitute: Substitute
  onConfirmed: (applicationId: string) => void
  onTaken: (taken: SubstituteTaken) => void
}) {
  const { t } = useTranslation("eventOverview")
  const { kind, name, range, confirm, isPending, error } = useConfirmSubstitute({
    eventId,
    term,
    list,
    substitute,
    onConfirmed,
    onTaken,
  })
  return (
    <section
      aria-label={t(`substitutes.proposal.title${kind}`)}
      className="flex flex-col items-start gap-3 rounded-lg border border-border-strong bg-card p-4 nested:border-border"
    >
      <h2 className="text-lg font-semibold">{t(`substitutes.proposal.title${kind}`)}</h2>
      <p className="text-sm">
        {t(
          substitute.gender === "FEMALE"
            ? "substitutes.proposal.bodyFemale"
            : "substitutes.proposal.bodyMale",
          { range, name },
        )}
      </p>
      <PendingButton
        isPending={isPending}
        className="w-full md:w-55"
        aria-label={`${t("substitutes.proposal.confirm")}: ${name}`}
        onClick={confirm}
      >
        {t("substitutes.proposal.confirm")}
      </PendingButton>
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error.message}</AlertDescription>
        </Alert>
      )}
    </section>
  )
}
