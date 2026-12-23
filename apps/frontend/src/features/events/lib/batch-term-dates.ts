import { addDays } from "date-fns"

import { isoToLocalDate, localDateToIso } from "@/lib/date-input"

import type { TermInput } from "@/features/events/api/terms"

import { hasTermBegun } from "./payment-date"

export const MAX_SERIES_COUNT = 100
const DAYS_PER_WEEK = 7

type TermPeriod = Pick<TermInput, "startsOn" | "endsOn">

export function shiftTermPeriodByWeeks(period: TermPeriod, weeks: number): TermPeriod {
  const shift = (value: string) => {
    const date = isoToLocalDate(value)
    return date ? localDateToIso(addDays(date, weeks * DAYS_PER_WEEK)) : ""
  }
  return { startsOn: shift(period.startsOn), endsOn: shift(period.endsOn) }
}

export function planBatchTermDates({
  period,
  countText,
  isSeries,
  isFixedDateRequired,
  today,
}: {
  period: TermPeriod
  countText: string
  isSeries: boolean
  isFixedDateRequired: boolean
  today: string
}) {
  const hasPeriod = Boolean(period.startsOn && period.endsOn)
  const count = Number(countText)
  const isValidCount = /^\d+$/.test(countText) && count >= 1 && count <= MAX_SERIES_COUNT
  const termPeriods =
    isSeries && isValidCount && hasPeriod
      ? Array.from({ length: count }, (_, index) => shiftTermPeriodByWeeks(period, index))
      : [period]
  const firstPaymentStart = isFixedDateRequired
    ? termPeriods.find(({ startsOn }) => !hasTermBegun(startsOn, today))?.startsOn
    : undefined
  return { hasPeriod, count, isValidCount, termPeriods, firstPaymentStart }
}
