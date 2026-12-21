import { isIsoDate, todayIsoInAppZone } from "@/lib/date-input"

type PaymentDateError =
  "paymentPeriod.dateRequired" | "paymentPeriod.dateInPast" | "terms.form.dateFormat"

export function paymentDateError(value: string): PaymentDateError | null {
  if (!value) return "paymentPeriod.dateRequired"
  if (!isIsoDate(value)) return "terms.form.dateFormat"
  if (value < todayIsoInAppZone()) return "paymentPeriod.dateInPast"
  return null
}
