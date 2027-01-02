import { toPragueWallTime } from "@/shared/domain/prague-wall-time"

/** The preview promises a calendar day, while the actual period starts at the time of saving. */
export function matchesPaymentDueDates(
  expected: { termId: string; dueAt: string }[],
  terms: { termId: string; renewed: boolean; paymentDueAt: Date | null }[],
): boolean {
  const renewed = terms.filter((term) => term.renewed)
  if (renewed.length !== expected.length) return false
  return renewed.every((term) => {
    const preview = expected.find((item) => item.termId === term.termId)
    return Boolean(
      preview &&
      term.paymentDueAt &&
      toPragueWallTime(new Date(preview.dueAt)).slice(0, 10) ===
        toPragueWallTime(term.paymentDueAt).slice(0, 10),
    )
  })
}
