import { fromPragueWallTime, toPragueWallTime } from "@/shared/domain/prague-wall-time"

const DAY_MS = 24 * 60 * 60 * 1000

/** The event's payment period with its past values. */
export type PaymentPeriod = {
  days: number
  changes: { previousDays: number; changedAt: Date }[]
}

/** D-156: a change applies only to periods that start after it. */
export function paymentPeriodDaysAt({ days, changes }: PaymentPeriod, at: Date): number {
  const [next] = changes
    .filter((change) => change.changedAt.getTime() > at.getTime())
    .sort((a, b) => a.changedAt.getTime() - b.changedAt.getTime())
  return next?.previousDays ?? days
}

/** US-112: a correction starts a full new period using the event's duration (D-099, D-101). */
export function computePaymentDeadline(input: {
  paymentPeriodStartedAt: Date | null
  paymentPeriod: PaymentPeriod
}): Date | null {
  const { paymentPeriodStartedAt, paymentPeriod } = input
  if (paymentPeriodStartedAt === null) return null
  const days = paymentPeriodDaysAt(paymentPeriod, paymentPeriodStartedAt)
  return new Date(paymentPeriodStartedAt.getTime() + days * DAY_MS)
}

/**
 * D-363: due no later than the day before the term starts; a confirmation on that day or later
 * is already overdue. A correction restarts the full period (D-101).
 */
export function computeOverviewPaymentDeadline(input: {
  confirmedAt: Date
  paymentPeriodStartedAt: Date | null
  startsOn: Date
  paymentPeriod: PaymentPeriod
}): Date {
  const { confirmedAt, paymentPeriodStartedAt, startsOn, paymentPeriod } = input
  if (paymentPeriodStartedAt !== null && paymentPeriodStartedAt > confirmedAt) {
    return computePaymentDeadline({ paymentPeriodStartedAt, paymentPeriod })!
  }
  const lastDay = new Date(startsOn.getTime() - DAY_MS).toISOString().slice(0, 10)
  if (toPragueWallTime(confirmedAt).slice(0, 10) >= lastDay) return confirmedAt
  const deadline = computePaymentDeadline({ paymentPeriodStartedAt: confirmedAt, paymentPeriod })!
  const latest = fromPragueWallTime(`${lastDay}T23:59`)!
  return deadline > latest ? latest : deadline
}
