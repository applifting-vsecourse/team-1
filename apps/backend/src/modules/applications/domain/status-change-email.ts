import { changeEmailKind } from "@/modules/applications/domain/status-transition"
import { StatusChangeResult } from "@/modules/applications/domain/term-status"
import { ApplicationChange } from "@/modules/participants/domain/submission-confirmation"

/** The e-mail about one stored status change, whether it is sent at once or queued. */
export function statusChangeEmail(
  result: StatusChangeResult,
  actorId: string | null,
): ApplicationChange {
  return {
    email: result.email,
    locale: result.locale,
    eventName: result.eventName,
    organizationName: result.organizationName,
    termName: result.termName,
    hadPayment: result.hadPayment,
    gender: result.gender,
    bankAccount: result.bankAccount,
    kind: changeEmailKind(result.to, result.from, actorId === null ? "SYSTEM" : "ORGANIZER"),
    application: result.application,
    // Payment details only where the application became confirmed (EMAILY.md, rows 2 and 5).
    isAmountChanged: result.to === "CONFIRMED",
  }
}

/** The final snapshot has every new status; the e-mail covers only terms changed by this decision. */
export function applicationDecisionEmail(
  results: StatusChangeResult[],
  actorId: string,
): ApplicationChange {
  const final = results[results.length - 1]!
  const changedNumbers = new Set(
    results.flatMap(({ application }) =>
      application.terms.filter((term) => term.includedInChange).map((term) => term.termNumber),
    ),
  )
  const terms = final.application.terms.map((term) => ({
    ...term,
    includedInChange: changedNumbers.has(term.termNumber),
  }))
  const change = statusChangeEmail(final, actorId)
  return {
    ...change,
    // Any newly evaluated term needs the general confirmation, even when a substitute is also confirmed.
    kind: results.some((result) => result.to === "CONFIRMED" && result.from === "TO_EVALUATE")
      ? "CONFIRMED"
      : change.kind,
    termName: terms
      .filter((term) => term.includedInChange)
      .map((term) => term.name)
      .join(", "),
    hadPayment: results.some((result) => result.hadPayment),
    application: { ...change.application, terms },
  }
}
