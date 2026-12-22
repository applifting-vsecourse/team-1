export type PaymentPeriodInput =
  { paymentPeriodDays: number } | { paymentDates: { termId: string; paymentDueOn: string }[] }

export type TermPaymentDate = {
  termId: string
  paymentDueOn: string | null
  endsOn: string
  cancelled: boolean
}

export type PaymentPeriodChange = {
  isPaymentDateFixed: boolean
  days: { previousDays: number; days: number } | null
  dates: { termId: string; previousDueOn: string | null; paymentDueOn: string | null }[]
}

export function planPaymentPeriodChange(
  currentDays: number,
  terms: TermPaymentDate[],
  input: PaymentPeriodInput,
  today: string,
): PaymentPeriodChange | { error: "PAYMENT_DATES_REQUIRED" | "PAYMENT_DATE_IN_PAST" } {
  if ("paymentPeriodDays" in input) {
    return {
      isPaymentDateFixed: false,
      days:
        currentDays === input.paymentPeriodDays
          ? null
          : { previousDays: currentDays, days: input.paymentPeriodDays },
      dates: terms
        .filter((term) => term.paymentDueOn !== null)
        .map((term) => ({
          termId: term.termId,
          previousDueOn: term.paymentDueOn,
          paymentDueOn: null,
        })),
    }
  }

  const active = terms.filter((term) => !term.cancelled && term.endsOn >= today)
  const requestedDates = new Map(input.paymentDates.map((date) => [date.termId, date.paymentDueOn]))
  if (
    requestedDates.size !== active.length ||
    active.some((term) => !requestedDates.has(term.termId))
  ) {
    return { error: "PAYMENT_DATES_REQUIRED" }
  }
  const dates = active
    .map((term) => ({
      termId: term.termId,
      previousDueOn: term.paymentDueOn,
      paymentDueOn: requestedDates.get(term.termId)!,
    }))
    .filter((term) => term.previousDueOn !== term.paymentDueOn)
  if (dates.some((term) => term.paymentDueOn < today)) return { error: "PAYMENT_DATE_IN_PAST" }
  return { isPaymentDateFixed: true, days: null, dates }
}

export function newTermPaymentDate(
  isPaymentDateFixed: boolean,
  paymentDueOn: string | undefined,
  today: string,
): string | undefined | { error: "PAYMENT_DATES_REQUIRED" | "PAYMENT_DATE_IN_PAST" } {
  if (!isPaymentDateFixed) return undefined
  if (!paymentDueOn) return { error: "PAYMENT_DATES_REQUIRED" }
  return paymentDueOn < today ? { error: "PAYMENT_DATE_IN_PAST" } : paymentDueOn
}
