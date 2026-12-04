import { isValidTermPeriod, isWithinMaxTermLength, sortTerms } from "./event-term"

describe("isValidTermPeriod", () => {
  it("accepts an end after the start and a one-day term", () => {
    expect(isValidTermPeriod("2027-08-02", "2027-08-08")).toBe(true)
    expect(isValidTermPeriod("2027-08-02", "2027-08-02")).toBe(true)
  })

  it("rejects an end before the start", () => {
    expect(isValidTermPeriod("2027-08-09", "2027-08-08")).toBe(false)
  })

  it("rejects malformed and impossible dates", () => {
    expect(isValidTermPeriod("9. 8. 2027", "2027-08-10")).toBe(false)
    expect(isValidTermPeriod("2027-02-30", "2027-03-10")).toBe(false)
    expect(isValidTermPeriod("2027-13-01", "2027-13-05")).toBe(false)
  })
})

describe("isWithinMaxTermLength (D-297)", () => {
  it("accepts a term of exactly one calendar year and anything shorter", () => {
    expect(isWithinMaxTermLength("2027-07-01", "2028-07-01")).toBe(true)
    expect(isWithinMaxTermLength("2027-07-01", "2027-07-01")).toBe(true)
    expect(isWithinMaxTermLength("2027-07-01", "2028-06-30")).toBe(true)
  })

  it("rejects a term one day longer than a year", () => {
    expect(isWithinMaxTermLength("2027-07-01", "2028-07-02")).toBe(false)
    expect(isWithinMaxTermLength("2027-12-31", "2029-01-01")).toBe(false)
    expect(isWithinMaxTermLength("0001-01-01", "9999-12-31")).toBe(false)
  })

  it("lets a term starting on 29 February end on 28 February of the next year", () => {
    expect(isWithinMaxTermLength("2028-02-29", "2029-02-28")).toBe(true)
    expect(isWithinMaxTermLength("2028-02-29", "2029-03-01")).toBe(false)
    // Into a leap year the year still ends on the same day.
    expect(isWithinMaxTermLength("2027-02-28", "2028-02-28")).toBe(true)
    expect(isWithinMaxTermLength("2027-02-28", "2028-02-29")).toBe(false)
  })

  it("does not limit the start in the past or far in the future", () => {
    expect(isWithinMaxTermLength("1990-05-01", "1990-05-10")).toBe(true)
    expect(isWithinMaxTermLength("9999-01-01", "9999-12-31")).toBe(true)
  })
})

describe("sortTerms", () => {
  it("orders by start date, then end date, then id — whatever the names are", () => {
    const terms = [
      { id: "c", name: null, startsOn: "2027-08-02", endsOn: "2027-08-08" },
      { id: "b", name: "A", startsOn: "2027-07-12", endsOn: "2027-07-18" },
      { id: "a", name: "Z", startsOn: "2027-07-12", endsOn: "2027-07-14" },
      { id: "d", name: null, startsOn: "2027-07-12", endsOn: "2027-07-18" },
    ]
    expect(sortTerms(terms).map((term) => term.id)).toEqual(["a", "b", "d", "c"])
    expect(terms[0].id).toBe("c")
  })
})
