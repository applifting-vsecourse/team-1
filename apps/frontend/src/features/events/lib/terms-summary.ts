import type { TFunction } from "i18next"

import { formatDateRange, formatMonthRange } from "@/lib/date"

import type { OrganizerEvent } from "@/features/events/api/events"

/** How many terms the event has and when they take place. */
export function termsSummary(event: OrganizerEvent, t: TFunction<"events">): string {
  if (event.termCount === 0 || !event.startsOn || !event.endsOn) {
    return t("header.noTerms")
  }
  return t("list.termsSummary", {
    count: event.termCount,
    months:
      event.termCount === 1
        ? formatDateRange(event.startsOn, event.endsOn, { shouldShowYear: true })
        : formatMonthRange(event.startsOn, event.endsOn),
  })
}
