import {
  isNightlyOccupancyAvailable,
  nightlyOccupancy,
  NightlyOccupancy,
} from "@/modules/events/domain/nightly-occupancy"

const date = (iso: string) => new Date(iso)
const termStart = date("2027-07-09")
const termEnd = date("2027-07-12")
const nightDate = (index: number): string => `2027-07-${String(9 + index).padStart(2, "0")}`
const fullStay = {
  id: "full",
  firstName: "Eva",
  lastName: "Horáková",
  lateArrivalAt: null,
  earlyDepartureAt: null,
}
const room = { id: "r1", name: "Room 1", gender: null, capacity: 7, extraBeds: 1, teamOccupants: 0 }
const occupancy = (
  stays: Parameters<typeof nightlyOccupancy>[0]["rooms"][number]["stays"],
  startsOn = termStart,
  endsOn = termEnd,
): NightlyOccupancy => nightlyOccupancy({ startsOn, endsOn, rooms: [{ ...room, stays }] })

describe("nightly occupancy", () => {
  it("includes every night of the term for a stay without times", () => {
    expect(occupancy([fullStay])).toEqual({
      beds: 8,
      nights: [
        { startsOn: "2027-07-09", endsOn: "2027-07-10", occupied: 1 },
        { startsOn: "2027-07-10", endsOn: "2027-07-11", occupied: 1 },
        { startsOn: "2027-07-11", endsOn: "2027-07-12", occupied: 1 },
      ],
      rooms: [
        {
          id: "r1",
          name: "Room 1",
          beds: 8,
          gender: null,
          nights: Array.from({ length: 3 }, (_, index) => ({
            startsOn: nightDate(index),
            occupied: 1,
            changes: [],
          })),
        },
      ],
    })
    expect(occupancy([])).toEqual({ beds: 8, nights: [], rooms: [] })
    expect(occupancy([fullStay], termStart, termStart)).toEqual({ beds: 8, nights: [], rooms: [] })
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
      const result = occupancy([
        {
          ...fullStay,
          lateArrivalAt: arrival ? date(arrival) : null,
          earlyDepartureAt: departure ? date(departure) : null,
        },
      ])
      expect(result.nights.map((night) => night.occupied)).toEqual(expected)
      const changes = result.rooms[0].nights.map((night) => night.changes.map(({ kind }) => kind))
      const firstNight = expected.indexOf(1)
      const lastNight = expected.lastIndexOf(1)
      expect(changes).toEqual(
        expected.map((_, index) =>
          firstNight > 0 && index === firstNight
            ? ["arrival"]
            : index === lastNight + 1
              ? ["departure"]
              : [],
        ),
      )
    },
  )

  it("keeps calendar nights consecutive on the March clock change and sums overlapping stays", () => {
    const result = occupancy(
      [
        fullStay,
        {
          ...fullStay,
          id: "short",
          lateArrivalAt: date("2027-03-28T04:00Z"),
          earlyDepartureAt: date("2027-03-29T04:00Z"),
        },
      ],
      date("2027-03-27"),
      date("2027-03-30"),
    )
    expect(result.nights.map((night) => night.occupied)).toEqual([1, 2, 1])
  })
  it("keeps the names of all arrivals and departures in their own room and night", () => {
    const { rooms, nights } = nightlyOccupancy({
      startsOn: termStart,
      endsOn: termEnd,
      rooms: [
        {
          ...room,
          stays: [
            { ...fullStay, id: "leaves", earlyDepartureAt: date("2027-07-10T03:59Z") },
            {
              ...fullStay,
              id: "arrives",
              firstName: "Iva",
              lateArrivalAt: date("2027-07-10T04:00Z"),
            },
            {
              ...fullStay,
              id: "day-only",
              lateArrivalAt: date("2027-07-11T08:00Z"),
              earlyDepartureAt: date("2027-07-11T11:00Z"),
            },
          ],
        },
        { ...room, id: "r2", stays: [fullStay] },
        { ...room, id: "r3", stays: [] },
      ],
    })
    expect(nights.map((night) => night.occupied)).toEqual([2, 2, 2])
    expect(rooms[0].nights.map((night) => night.changes)).toEqual([
      [],
      [
        { id: "arrives", kind: "arrival", firstName: "Iva", lastName: "Horáková" },
        { id: "leaves", kind: "departure", firstName: "Eva", lastName: "Horáková" },
      ],
      [],
    ])
    expect(rooms[1].nights).toEqual(
      Array.from({ length: 3 }, (_, index) => ({
        startsOn: nightDate(index),
        occupied: 1,
        changes: [],
      })),
    )
    expect(rooms[2].nights).toEqual(
      Array.from({ length: 3 }, (_, index) => ({
        startsOn: nightDate(index),
        occupied: 0,
        changes: [],
      })),
    )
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
