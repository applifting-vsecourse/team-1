import { describe, expect, it } from "vitest"

import { checkStay, toFields } from "@/features/participant/components/StayDialog/lib/stay-form"

const term = { startsOn: "2027-07-12", endsOn: "2027-07-19" }
const fields = (arrival: [string, string], departure: [string, string] = ["", ""]) => ({
  arrivalDate: arrival[0],
  arrivalTime: arrival[1],
  departureDate: departure[0],
  departureTime: departure[1],
})

describe("checkStay", () => {
  it("accepts empty sides and sends them as null", () => {
    expect(checkStay(fields(["", ""]), term)).toEqual({
      errors: {},
      stay: { lateArrival: null, earlyDeparture: null },
    })
  })

  it("refuses half a value and a day outside the term", () => {
    expect(checkStay(fields(["2027-07-13", ""], ["2027-07-20", "10:00"]), term).errors).toEqual({
      arrival: "invalid",
      departure: "outside",
    })
  })

  it("refuses a departure that is not after the arrival", () => {
    expect(
      checkStay(fields(["2027-07-13", "10:00"], ["2027-07-13", "10:00"]), term).errors,
    ).toEqual({ departure: "beforeArrival" })
  })

  it("splits a saved stay back into the fields", () => {
    expect(toFields({ lateArrival: "2027-07-13T10:30", earlyDeparture: null })).toEqual(
      fields(["2027-07-13", "10:30"]),
    )
  })
})
