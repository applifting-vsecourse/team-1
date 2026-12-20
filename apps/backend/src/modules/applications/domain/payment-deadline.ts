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

/** D-099: late confirmation is already overdue; a correction restarts the full period (D-100). */
export function computeOverviewPaymentDeadline(input: {
  confirmedAt: Date
  paymentPeriodStartedAt: Date | null
  startsOn: Date
  paymentPeriod: PaymentPeriod
}): Date {
  const { confirmedAt, paymentPeriodStartedAt, startsOn, paymentPeriod } = input
  const restartedLater =
    paymentPeriodStartedAt !== null && paymentPeriodStartedAt.getTime() > confirmedAt.getTime()
  const days = paymentPeriodDaysAt(paymentPeriod, confirmedAt)
  if (!restartedLater && confirmedAt.getTime() >= startsOn.getTime() - days * DAY_MS) {
    return confirmedAt
  }
  return computePaymentDeadline({
    paymentPeriodStartedAt: restartedLater ? paymentPeriodStartedAt : confirmedAt,
    paymentPeriod,
  })!
}
