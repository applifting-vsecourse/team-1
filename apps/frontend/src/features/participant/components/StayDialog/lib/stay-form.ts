import { isIsoDate, parseTimeInput, splitDateTime } from "@/lib/date-input"

import type { Stay } from "@/features/participant/api/applications"

export type StayFormFields = {
  arrivalDate: string
  arrivalTime: string
  departureDate: string
  departureTime: string
}

export type StayFormError = "invalid" | "outside" | "beforeArrival"

export const toFields = (stay: Stay): StayFormFields => {
  const arrival = splitDateTime(stay.lateArrival ?? "")
  const departure = splitDateTime(stay.earlyDeparture ?? "")
  return {
    arrivalDate: arrival.date,
    arrivalTime: arrival.time,
    departureDate: departure.date,
    departureTime: departure.time,
  }
}

/** One value: `null` when empty, an error when only half of it is there or it is not a day and time. */
const combine = (date: string, time: string): { value: string | null; isInvalid: boolean } => {
  if (date.trim() === "" && time.trim() === "") return { value: null, isInvalid: false }
  const parsed = parseTimeInput(time)
  return isIsoDate(date) && parsed
    ? { value: `${date}T${parsed}`, isInvalid: false }
    : { value: null, isInvalid: true }
}

/** What would be saved, and what is wrong with each side; nothing may be saved while either is set. */
export function checkStay(fields: StayFormFields, term: { startsOn: string; endsOn: string }) {
  const arrival = combine(fields.arrivalDate, fields.arrivalTime)
  const departure = combine(fields.departureDate, fields.departureTime)
  const outside = (value: string | null) =>
    value !== null && (value.slice(0, 10) < term.startsOn || value.slice(0, 10) > term.endsOn)
  const errors: { arrival?: StayFormError; departure?: StayFormError } = {}
  if (arrival.isInvalid) errors.arrival = "invalid"
  else if (outside(arrival.value)) errors.arrival = "outside"
  if (departure.isInvalid) errors.departure = "invalid"
  else if (outside(departure.value)) errors.departure = "outside"
  if (
    !errors.arrival &&
    !errors.departure &&
    arrival.value &&
    departure.value &&
    departure.value <= arrival.value
  ) {
    errors.departure = "beforeArrival"
  }
  return { errors, stay: { lateArrival: arrival.value, earlyDeparture: departure.value } }
}
