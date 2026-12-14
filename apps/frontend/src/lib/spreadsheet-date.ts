import { parseISO } from "date-fns"

import { currentLanguage } from "@/i18n"

// `write-excel-file` counts Excel's date number from the UTC time of a `Date`, so the day and time
// the screen shows (local ones) go in as if they were UTC. A local midnight in Prague would
// otherwise land on the previous day.
function dateCell(iso: string, format: string) {
  const date = parseISO(iso)
  return {
    value: new Date(
      Date.UTC(
        date.getFullYear(),
        date.getMonth(),
        date.getDate(),
        date.getHours(),
        date.getMinutes(),
      ),
    ),
    format,
  }
}

const dayFormat = () => (currentLanguage() === "cs" ? "d. m. yyyy" : "d mmm yyyy")

/** A date cell that Excel sorts as a date, shown the way `formatDate` shows it. */
export const spreadsheetDate = (iso: string) => dateCell(iso, dayFormat())

/** The same with the time of day, as `formatDateTime`. */
export const spreadsheetDateTime = (iso: string) => dateCell(iso, `${dayFormat()} h:mm`)
