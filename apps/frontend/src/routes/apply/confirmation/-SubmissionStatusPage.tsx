import { useSuspenseQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { submissionStatusQueryOptions } from "@/features/application-form/api/submissionStatus"
import { AccountBlock } from "@/features/application-form/components/AccountBlock/AccountBlock"
import type { SignedInParticipant } from "@/features/application-form/components/AccountBlock/lib/account-action"
import { ApplicationSummary } from "@/features/application-form/components/ApplicationSummary/ApplicationSummary"
import { hasPayableAmount } from "@/features/application-form/components/ApplicationSummary/lib/has-payable-amount"
import { Celebration } from "@/features/application-form/components/Celebration"
import { SubmissionState } from "@/features/application-form/components/SubmissionState/SubmissionState"

function focusHeading(heading: HTMLHeadingElement | null) {
  heading?.focus()
}

type SubmissionStatusPageProps = {
  accessToken: string
  /**
   * The signed-in participant account; `null` when nobody (or an organizer) is signed in,
   * `"loading"` while the session is still being read — the action in the account block
   * waits for it, so a signed-in applicant never sees the sign-in link first.
   */
  signedInParticipant?: SignedInParticipant | "loading" | null
}

/**
 * The page right after sending, one 800 px column: what happened (one block per state), a summary
 * per participant with the term states and — for a confirmed term — what to pay and where, and how
 * the applicant gets back. A waitlisted term is never given a place in line (docs/PROJEKT.md, 2026-10-21).
 * Only a confirmed place is celebrated (Luma, Cal.com): the camp assembles (M31) and the sticker
 * sticks (M32); otherwise the waiting camp stays still (Figma hides the M04 check by the heading).
 */
// Figma v2: K vyhodnocení · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=15751-1267 (360 px: 15751-1297)
// Figma v2: Potvrzené termíny · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=15314-2 (360 px: 15314-42)
// Figma v2: Potvrzený i náhradník · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=15546-11026 (360 px: 15546-11084)
// Figma v2: Vše náhradník · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=15546-11142 (360 px: 15546-11172)
export function SubmissionStatusPage({
  accessToken,
  signedInParticipant = null,
}: SubmissionStatusPageProps) {
  const { t } = useTranslation("applicationForm")
  const { data } = useSuspenseQuery(submissionStatusQueryOptions(accessToken))
  if (data.applications.length === 0) return null
  const statuses = new Set(
    data.applications.flatMap((application) => application.terms.map((term) => term.status)),
  )
  const states = (["CONFIRMED", "TO_EVALUATE", "WAITLISTED"] as const).filter((status) =>
    statuses.has(status),
  )
  const hasConfirmedTerm = statuses.has("CONFIRMED")
  // A paid (or free) application still has its payment, with nothing left to pay.
  const hasAmountDue = data.applications.some(hasPayableAmount)

  return (
    <div className="px-4 pt-6 pb-16 md:px-6 md:pt-12">
      <div className="mx-auto flex w-full max-w-reading flex-col gap-6">
        {/* Centred like the empty, error and system pages: the illustration above the heading. */}
        <div className="flex flex-col items-center gap-4 text-center sm:gap-6">
          <Celebration hasConfirmedTerm={hasConfirmedTerm} />
          <div className="flex w-full max-w-140 flex-col gap-2">
            <h1
              tabIndex={-1}
              ref={focusHeading}
              className="text-2xl font-bold tracking-tight text-balance md:text-3xl/10"
            >
              {t("confirmation.title")}
            </h1>
            <p className="text-muted-foreground">
              {t("confirmation.subtitle", { event: data.eventName, email: data.email })}
            </p>
          </div>
        </div>

        {states.map((status) => (
          <SubmissionState
            key={status}
            status={status}
            isTextShown={status !== "CONFIRMED" || hasAmountDue}
          />
        ))}

        {data.applications.map((application) => (
          <ApplicationSummary
            key={application.id}
            application={application}
            eventName={data.eventName}
          />
        ))}

        <AccountBlock
          data={data}
          signedInParticipant={signedInParticipant}
        />
      </div>
    </div>
  )
}
