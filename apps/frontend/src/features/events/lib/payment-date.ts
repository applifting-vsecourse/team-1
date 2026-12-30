import { formatDate } from "@/lib/date"
import { isIsoDate, todayIsoInAppZone } from "@/lib/date-input"

type PaymentDateError =
  | "paymentPeriod.dateRequired"
  | "paymentPeriod.dateInPast"
  | "paymentPeriod.dateAfterStart"
  | "terms.form.dateFormat"

/** The latest due date of a term: the day before it starts (D-382). */
export function latestPaymentDate(startsOn: string): string | undefined {
  if (!isIsoDate(startsOn)) return undefined
  const day = new Date(`${startsOn}T00:00:00Z`)
  day.setUTCDate(day.getUTCDate() - 1)
  return day.toISOString().slice(0, 10)
}

/** A term that has begun takes no due date; a start that isn't a date yet counts as not begun. */
export function hasTermBegun(startsOn: string, today = todayIsoInAppZone()): boolean {
  return isIsoDate(startsOn) && startsOn <= today
}

/** Values for the `{{date}}` placeholder of the messages above. */
export function paymentDateErrorParams(startsOn: string) {
  const latest = latestPaymentDate(startsOn)
  return { date: latest ? formatDate(latest) : "" }
}

export function paymentDateError(value: string, startsOn: string): PaymentDateError | null {
  if (!value) return "paymentPeriod.dateRequired"
  if (!isIsoDate(value)) return "terms.form.dateFormat"
  if (value < todayIsoInAppZone()) return "paymentPeriod.dateInPast"
  const latest = latestPaymentDate(startsOn)
  if (latest && value > latest) return "paymentPeriod.dateAfterStart"
  return null
}
