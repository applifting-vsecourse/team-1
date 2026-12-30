import { currentLanguage, i18n } from "@/i18n"
import { formatDate } from "@/lib/date"
import { todayIsoInAppZone } from "@/lib/date-input"

import type { OrganizerEvent } from "@/features/events/api/events"

export const REGISTRATION_SCHEDULE_ANCHOR = "registration-schedule"

const pragueTime = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/Prague",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
})

export function pragueLaunchFields(date: Date) {
  return { date: todayIsoInAppZone(date), time: pragueTime.format(date) }
}

export function registrationDate(instant: string) {
  return formatDate(pragueLaunchFields(new Date(instant)).date)
}

export function registrationDateTime(instant: string) {
  const instantDate = new Date(instant)
  const { date, time } = pragueLaunchFields(instantDate)
  return i18n.t("events:registration.dateTime", {
    date: formatDate(date),
    time: currentLanguage() === "cs" ? time.replace(/^0/, "") : time,
  })
}

export function canLaunchNow(event: OrganizerEvent) {
  return event.missing.length === 0 && !event.allTermsStarted
}
