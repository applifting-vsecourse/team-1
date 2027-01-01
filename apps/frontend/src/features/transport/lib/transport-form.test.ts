import { describe, expect, it } from "vitest"

import {
  createTransportSchema,
  toTransportInput,
  transportDefaults,
} from "@/features/transport/lib/transport-form"

const messages = {
  required: "required",
  tooLong: "tooLong",
  capacityInvalid: "capacity",
  whenInvalid: "when",
  afterTermEnd: "afterEnd",
}
const ride = {
  name: "Bus",
  departurePlace: "Station",
  departureAt: "2027-07-01T08:00",
  capacity: "",
  instructions: "",
}
const errorsOf = (values: typeof ride, isRide = true) =>
  createTransportSchema({ isRide, termEndsOn: "2027-07-07", messages })
    .safeParse(values)
    .error?.issues.map((issue) => issue.message) ?? []

describe("createTransportSchema", () => {
  it("accepts a ride without a capacity", () => {
    expect(errorsOf(ride)).toEqual([])
  })

  it("rejects a departure after the term and a capacity that is not a positive whole number", () => {
    expect(errorsOf({ ...ride, departureAt: "2027-07-08T08:00" })).toEqual(["afterEnd"])
    expect(errorsOf({ ...ride, capacity: "0" })).toEqual(["capacity"])
  })

  it("checks only the instructions of own transport", () => {
    expect(errorsOf({ ...ride, name: "", departureAt: "" }, false)).toEqual([])
  })
})

describe("toTransportInput", () => {
  it("sends only the instructions of own transport and no limit for an empty capacity", () => {
    expect(toTransportInput(transportDefaults(), false)).toEqual({ instructions: "" })
    expect(toTransportInput(ride, true)).toMatchObject({ capacity: null })
  })
})
