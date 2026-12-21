/** What to record when the organizer saves the period; `null` when nothing changes. */
export function planPaymentPeriodChange(
  currentDays: number,
  days: number,
): { previousDays: number; days: number } | null {
  return currentDays === days ? null : { previousDays: currentDays, days }
}
