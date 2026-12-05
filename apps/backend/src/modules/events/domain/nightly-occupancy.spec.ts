import {
  isNightlyOccupancyAvailable,
  nightlyOccupancy,
} from "@/modules/events/domain/nightly-occupancy"

const date = (iso: string) => new Date(iso)
const termStart = date("2027-07-09")
const termEnd = date("2027-07-12")

describe("nightly occupancy", () => {
  it("includes every night of the term for a stay without times", () => {
    expect(
      nightlyOccupancy(termStart, termEnd, 8, [{ lateArrivalAt: null, earlyDepartureAt: null }]),
    ).toEqual({
      beds: 8,
      nights: [
        { startsOn: "2027-07-09", endsOn: "2027-07-10", occupied: 1 },
        { startsOn: "2027-07-10", endsOn: "2027-07-11", occupied: 1 },
        { startsOn: "2027-07-11", endsOn: "2027-07-12", occupied: 1 },
      ],
    })
    expect(nightlyOccupancy(termStart, termEnd, 8, [])).toEqual({ beds: 8, nights: [] })
  })

  it.each([
    ["2027-07-10T03:59Z", null, [1, 1, 1]],
    ["2027-07-10T04:00Z", null, [0, 1, 1]],
    // Departure on 11 July in Prague, at 00:00, 05:00 and 06:00: the night 10 → 11 counts.
    [null, "2027-07-10T22:00Z", [1, 1, 0]],
    [null, "2027-07-11T03:00Z", [1, 1, 0]],
    [null, "2027-07-11T04:00Z", [1, 1, 0]],
    // 23:59 on 10 July in Prague.
    [null, "2027-07-10T21:59Z", [1, 0, 0]],
  ] as const)(
    "applies the 06:00 boundary to arrivals only, in Prague time (arrival %s, departure %s)",
    (arrival, departure, expected) => {
      const result = nightlyOccupancy(termStart, termEnd, 8, [
        {
          lateArrivalAt: arrival ? date(arrival) : null,
          earlyDepartureAt: departure ? date(departure) : null,
        },
      ])
      expect(result.nights.map((night) => night.occupied)).toEqual(expected)
    },
  )

  it("keeps calendar nights consecutive on the March clock change and sums overlapping stays", () => {
    const result = nightlyOccupancy(date("2027-03-27"), date("2027-03-30"), 8, [
      { lateArrivalAt: null, earlyDepartureAt: null },
      { lateArrivalAt: date("2027-03-28T04:00Z"), earlyDepartureAt: date("2027-03-29T04:00Z") },
    ])
    expect(result.nights.map((night) => night.occupied)).toEqual([1, 2, 1])
  })
})

describe("nightly occupancy availability", () => {
  it.each([
    ["2027-07-10", "2027-07-10T21:59:59Z", "2027-07-10T22:00:00Z"],
    ["2027-01-10", "2027-01-10T22:59:59Z", "2027-01-10T23:00:00Z"],
  ])("expires the report for %s at the next Prague midnight", (endsOn, before, after) => {
    expect(isNightlyOccupancyAvailable(new Date(endsOn), new Date(before))).toBe(true)
    expect(isNightlyOccupancyAvailable(new Date(endsOn), new Date(after))).toBe(false)
  })
})
