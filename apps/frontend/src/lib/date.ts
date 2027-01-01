import { parseISO } from "date-fns"

import { currentLanguage, INTL_LOCALES, type Language } from "@/i18n"
import { todayIsoInAppZone } from "@/lib/date-input"

type DateInput = string | number | Date

const toDate = (date: DateInput) => (typeof date === "string" ? parseISO(date) : date)

/** cs: `7. 2. 2027`, en: `7 Feb 2027` */
export function formatDate(date: DateInput, language: Language = currentLanguage()) {
  return new Intl.DateTimeFormat(INTL_LOCALES[language], { dateStyle: "medium" }).format(
    toDate(date),
  )
}

/** Calendar day of an instant in the organization's time zone, independent of the browser. */
export function formatDateInAppZone(instant: string, language: Language = currentLanguage()) {
  return formatDate(todayIsoInAppZone(new Date(instant)), language)
}

/** cs: `7. února 2027`, en: `7 February 2027` */
export function formatDateLong(date: DateInput, language: Language = currentLanguage()) {
  return new Intl.DateTimeFormat(INTL_LOCALES[language], { dateStyle: "long" }).format(toDate(date))
}

/** cs: `7. 2. 2027 20:00`, en: `7 Feb 2027, 20:00` */
export function formatDateTime(date: DateInput, language: Language = currentLanguage()) {
  return new Intl.DateTimeFormat(INTL_LOCALES[language], {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(toDate(date))
}

/** The time of day, always two digits: `09:12` */
export function formatTime(date: DateInput, language: Language = currentLanguage()) {
  return new Intl.DateTimeFormat(INTL_LOCALES[language], {
    hour: "2-digit",
    minute: "2-digit",
  }).format(toDate(date))
}

type RangeOptions = {
  /** Append the year (of the end date). */
  shouldShowYear?: boolean
  language?: Language
}

const asDate = (date: DateInput) => new Date(toDate(date))

const monthName = (date: Date, style: "short" | "long", language: Language) =>
  new Intl.DateTimeFormat(INTL_LOCALES[language], { month: style }).format(date)

/**
 * A run of days, as in the price list — cs: `12.–18. 7. 2027`, en: `12–18 Jul 2027`.
 * Without the year: `12.–18. 7.` / `12–18 Jul`.
 */
export function formatDateRange(
  start: DateInput,
  end: DateInput,
  { shouldShowYear = false, language = currentLanguage() }: RangeOptions = {},
) {
  const a = asDate(start)
  const b = asDate(end)
  const isSameMonth = a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth()
  const isSameYear = a.getFullYear() === b.getFullYear()
  const year = shouldShowYear ? ` ${b.getFullYear()}` : ""

  if (language === "cs") {
    const dayMonth = (date: Date) => `${date.getDate()}. ${date.getMonth() + 1}.`
    if (isSameMonth) return `${a.getDate()}.–${b.getDate()}. ${b.getMonth() + 1}.${year}`
    if (isSameYear || !shouldShowYear) return `${dayMonth(a)} – ${dayMonth(b)}${year}`
    return `${dayMonth(a)} ${a.getFullYear()} – ${dayMonth(b)}${year}`
  }

  const dayMonth = (date: Date) => `${date.getDate()} ${monthName(date, "short", language)}`
  if (isSameMonth) return `${a.getDate()}–${dayMonth(b)}${year}`
  if (isSameYear || !shouldShowYear) return `${dayMonth(a)} – ${dayMonth(b)}${year}`
  return `${dayMonth(a)} ${a.getFullYear()} – ${dayMonth(b)}${year}`
}

/** Day and month only, cs: `5. 7.`, en: `5 Jul`. */
export function formatDayMonth(date: DateInput, language: Language = currentLanguage()) {
  return new Intl.DateTimeFormat(INTL_LOCALES[language], {
    day: "numeric",
    month: language === "cs" ? "numeric" : "short",
  }).format(toDate(date))
}

/** A short day label, cs: `So 3. 7.`, en: `Sat 3 Jul`. */
export function formatWeekdayDate(date: DateInput, language: Language = currentLanguage()) {
  const label = new Intl.DateTimeFormat(INTL_LOCALES[language], {
    weekday: "short",
    day: "numeric",
    month: language === "cs" ? "numeric" : "short",
  }).format(toDate(date))
  return label.charAt(0).toLocaleUpperCase(INTL_LOCALES[language]) + label.slice(1)
}

/** The weekday beside a date tile, cs: `So`, en: `Sat`. */
export function formatWeekday(date: DateInput, language: Language = currentLanguage()) {
  const label = new Intl.DateTimeFormat(INTL_LOCALES[language], { weekday: "short" }).format(
    toDate(date),
  )
  return label.charAt(0).toLocaleUpperCase(INTL_LOCALES[language]) + label.slice(1)
}

/** The short month of a date tile — cs: `čvc`, en: `Jul`. */
export function formatMonthShort(date: DateInput, language: Language = currentLanguage()) {
  return monthName(asDate(date), "short", language)
}

/** The months an event spans — cs: `červenec–srpen 2027`, en: `July–August 2027`. */
export function formatMonthRange(
  start: DateInput,
  end: DateInput,
  language: Language = currentLanguage(),
) {
  const a = asDate(start)
  const b = asDate(end)
  const first = monthName(a, "long", language)
  const last = monthName(b, "long", language)

  if (a.getFullYear() === b.getFullYear()) {
    return first === last ? `${first} ${b.getFullYear()}` : `${first}–${last} ${b.getFullYear()}`
  }
  return `${first} ${a.getFullYear()}–${last} ${b.getFullYear()}`
}
