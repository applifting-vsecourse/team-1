import { fromPragueWallTime, toPragueWallTime } from "@/shared/domain/prague-wall-time"

const DAY_MS = 24 * 60 * 60 * 1000

/** The event's payment period with its past values. */
export type PaymentPeriod = {
  days: number
  changes: { previousDays: number; changedAt: Date }[]
}

export type FixedPaymentDate = {
  paymentDueOn: Date | null
  paymentDateChanges: { previousDueOn: Date | null; changedAt: Date }[]
}

function fixedPaymentDeadlineAt(
  fixedPaymentDate: FixedPaymentDate | undefined,
  startedAt: Date,
): Date | null {
  if (!fixedPaymentDate) return null
  const [next] = fixedPaymentDate.paymentDateChanges
    .filter((change) => change.changedAt > startedAt)
    .sort((a, b) => a.changedAt.getTime() - b.changedAt.getTime())
  const day = next ? next.previousDueOn : fixedPaymentDate.paymentDueOn
  if (!day) return null
  const lastMinute = fromPragueWallTime(`${day.toISOString().slice(0, 10)}T23:59`)!
  return new Date(lastMinute.getTime() + 59_999)
}

/** D-156: a change applies only to periods that start after it. */
export function paymentPeriodDaysAt({ days, changes }: PaymentPeriod, at: Date): number {
  const [next] = changes
    .filter((change) => change.changedAt.getTime() > at.getTime())
    .sort((a, b) => a.changedAt.getTime() - b.changedAt.getTime())
  return next?.previousDays ?? days
}

/** The same wall time in Prague that many calendar days later, also across a clock change. */
function addPragueDays(instant: Date, days: number): Date {
  const shifted = new Date(instant.getTime() + days * DAY_MS)
  return new Date(shifted.getTime() + pragueOffsetMs(instant) - pragueOffsetMs(shifted))
}

function pragueOffsetMs(instant: Date): number {
  const minute = Math.floor(instant.getTime() / 60_000) * 60_000
  return Date.parse(`${toPragueWallTime(instant)}:00Z`) - minute
}

/**
 * D-363: the period runs from its start, at most to the day before the term. A start on that day or
 * later is already overdue. The same holds for a period restarted by a correction (D-380).
 */
export function computePaymentDeadline(input: {
  paymentPeriodStartedAt: Date | null
  startsOn: Date
  paymentPeriod: PaymentPeriod
  fixedPaymentDate?: FixedPaymentDate
}): Date | null {
  const { paymentPeriodStartedAt: startedAt, startsOn, paymentPeriod } = input
  if (startedAt === null) return null
  const startDay = toPragueWallTime(startedAt).slice(0, 10)
  const fixedDeadline = fixedPaymentDeadlineAt(input.fixedPaymentDate, startedAt)
  if (fixedDeadline) {
    // D-382: an older fixed date may still be in the future after the term has begun.
    const termHasBegun = startDay >= startsOn.toISOString().slice(0, 10)
    return termHasBegun && fixedDeadline > startedAt ? startedAt : fixedDeadline
  }
  const lastDayMs = startsOn.getTime() - DAY_MS
  const lastDay = new Date(lastDayMs).toISOString().slice(0, 10)
  if (startDay >= lastDay) return startedAt
  const latest = fromPragueWallTime(`${lastDay}T23:59`)!
  const days = paymentPeriodDaysAt(paymentPeriod, startedAt)
  // Cap by calendar day first, since adding a large period can overflow Date.
  const remainingDays = (lastDayMs - Date.parse(startDay)) / DAY_MS
  if (days > remainingDays) return latest
  const deadline = addPragueDays(startedAt, days)
  return deadline > latest ? latest : deadline
}

/** The period runs from the confirmation, or from a later correction that restarted it (D-101). */
export function computeOverviewPaymentDeadline(input: {
  confirmedAt: Date
  paymentPeriodStartedAt: Date | null
  startsOn: Date
  paymentPeriod: PaymentPeriod
  fixedPaymentDate?: FixedPaymentDate
}): Date {
  const { confirmedAt, paymentPeriodStartedAt } = input
  const isRestarted = paymentPeriodStartedAt !== null && paymentPeriodStartedAt > confirmedAt
  return computePaymentDeadline({
    ...input,
    paymentPeriodStartedAt: isRestarted ? paymentPeriodStartedAt : confirmedAt,
  })!
}
