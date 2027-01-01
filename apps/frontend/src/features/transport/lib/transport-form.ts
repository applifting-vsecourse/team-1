import { z } from "zod"

import type { TransportSummary } from "@/features/transport/api/transport"
import { dayOf, fromDateTimeValue, toDateTimeValue } from "@/features/transport/lib/departure"

export type TransportValues = {
  name: string
  departurePlace: string
  departureAt: string
  capacity: string
  instructions: string
}

/** The largest whole number the database column holds. */
// Mirrors MAX_CAPACITY in the backend transport domain: there is no package shared by the apps.
const MAX_CAPACITY = 2_147_483_647

const isCapacity = (value: string) =>
  value === "" || (/^\d+$/.test(value) && Number(value) > 0 && Number(value) <= MAX_CAPACITY)

/** Own transport has only instructions, a ride also a name, a place, a time and a capacity. */
export function createTransportSchema({
  isRide,
  termEndsOn,
  messages,
}: {
  isRide: boolean
  termEndsOn: string
  messages: {
    required: string
    tooLong: string
    capacityInvalid: string
    whenInvalid: string
    afterTermEnd: string
  }
}) {
  return z
    .object({
      name: isRide
        ? z.string().trim().min(1, messages.required).max(100, messages.tooLong)
        : z.string(),
      departurePlace: isRide
        ? z.string().trim().min(1, messages.required).max(200, messages.tooLong)
        : z.string(),
      departureAt: z.string(),
      capacity: isRide
        ? z.string().trim().refine(isCapacity, messages.capacityInvalid)
        : z.string(),
      instructions: z.string().trim().max(2000, messages.tooLong),
    })
    .superRefine((values, context) => {
      if (!isRide) return
      if (fromDateTimeValue(values.departureAt) === null) {
        context.addIssue({ code: "custom", path: ["departureAt"], message: messages.whenInvalid })
      } else if (dayOf(values.departureAt) > termEndsOn) {
        context.addIssue({ code: "custom", path: ["departureAt"], message: messages.afterTermEnd })
      }
    })
}

export function transportDefaults(transport?: TransportSummary): TransportValues {
  return {
    name: transport?.name ?? "",
    departurePlace: transport?.departurePlace ?? "",
    departureAt: transport?.departureAt ? toDateTimeValue(transport.departureAt) : "",
    capacity: String(transport?.capacity ?? ""),
    instructions: transport?.instructions ?? "",
  }
}

/** What is sent to the API; an empty capacity means no limit. */
export function toTransportInput(values: TransportValues, isRide: boolean) {
  return isRide
    ? {
        name: values.name,
        departurePlace: values.departurePlace,
        departureAt: fromDateTimeValue(values.departureAt) ?? "",
        capacity: values.capacity === "" ? null : Number(values.capacity),
        instructions: values.instructions,
      }
    : { instructions: values.instructions }
}
