export type PaymentPeriodInput =
  { paymentPeriodDays: number } | { paymentDates: { termId: string; paymentDueOn: string }[] }

export type TermPaymentDate = {
  termId: string
  paymentDueOn: string | null
  startsOn: string
  endsOn: string
  cancelled: boolean
}

export type PaymentPeriodChange = {
  isPaymentDateFixed: boolean
  days: { previousDays: number; days: number } | null
  dates: { termId: string; previousDueOn: string | null; paymentDueOn: string | null }[]
}

export type PaymentDateError = {
  error: "PAYMENT_DATES_REQUIRED" | "PAYMENT_DATE_IN_PAST" | "PAYMENT_DATE_AFTER_TERM_START"
  /** Latest allowed due date, for the message. */
  latest?: string
}

function dateError(paymentDueOn: string, startsOn: string, today: string): PaymentDateError | null {
  if (paymentDueOn < today) return { error: "PAYMENT_DATE_IN_PAST" }
  if (paymentDueOn >= startsOn) {
    return { error: "PAYMENT_DATE_AFTER_TERM_START", latest: dayBefore(startsOn) }
  }
  return null
}

function dayBefore(isoDate: string): string {
  const date = new Date(`${isoDate}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() - 1)
  return date.toISOString().slice(0, 10)
}

export function planPaymentPeriodChange(
  currentDays: number,
  terms: TermPaymentDate[],
  input: PaymentPeriodInput,
  today: string,
): PaymentPeriodChange | PaymentDateError {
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

  // A term that has begun takes no due date: it can't be earlier than today and before the start.
  const active = terms.filter((term) => !term.cancelled && term.startsOn > today)
  const requestedDates = new Map(input.paymentDates.map((date) => [date.termId, date.paymentDueOn]))
  // A term may have started at midnight or been added since the form opened.
  // Use one validation error for stale and incomplete forms: saving a partial set
  // could leave a new term without a due date or change one that has already started.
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
  const startsOn = new Map(active.map((term) => [term.termId, term.startsOn]))
  for (const term of dates) {
    const error = dateError(term.paymentDueOn, startsOn.get(term.termId)!, today)
    if (error) return error
  }
  return { isPaymentDateFixed: true, days: null, dates }
}

export function needsNewPaymentDate(
  current: { isPaymentDateFixed: boolean; startsOn: string; paymentDueOn: string | null },
  startsOn: string,
  today: string,
): boolean {
  return (
    current.isPaymentDateFixed &&
    startsOn !== current.startsOn &&
    startsOn > today &&
    (!current.paymentDueOn || current.paymentDueOn >= startsOn)
  )
}

export function newTermPaymentDate(
  isPaymentDateFixed: boolean,
  paymentDueOn: string | undefined,
  startsOn: string,
  today: string,
): string | undefined | PaymentDateError {
  if (!isPaymentDateFixed) return undefined
  if (paymentDueOn) return dateError(paymentDueOn, startsOn, today) ?? paymentDueOn
  return startsOn <= today ? undefined : { error: "PAYMENT_DATES_REQUIRED" }
}
