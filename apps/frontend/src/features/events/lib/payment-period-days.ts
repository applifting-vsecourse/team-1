export const MIN_DAYS = 1
export const MAX_DAYS = 2_147_483_647

export function paymentPeriodDaysError(
  value: string,
): "paymentPeriod.invalid" | "paymentPeriod.tooLarge" | null {
  const count = Number(value)
  if (!/^\d+$/.test(value) || count < MIN_DAYS) return "paymentPeriod.invalid"
  if (count > MAX_DAYS) return "paymentPeriod.tooLarge"
  return null
}
