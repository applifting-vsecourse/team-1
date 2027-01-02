import { decideTransportRemoval, type TransportRemoval } from "./transport-removal"

const ride: TransportRemoval = {
  kind: "OWN",
  name: "",
  eventName: "Summer camp",
  termId: "t1",
  termNumber: 7,
  termName: null,
  otherTermNamesOnSameDates: ["Swimming"],
  startsOn: "2027-07-12",
  endsOn: "2027-07-18",
  participants: [
    { applicationId: "a1", userId: null, name: "Alex" },
    { applicationId: "a2", userId: "u2", name: "Robin" },
  ],
}

describe("removing transport", () => {
  it("counts choices without an account for confirmation but sends them no notification", () => {
    expect(decideTransportRemoval(ride, false)).toEqual({ allowed: false, count: 2 })
    expect(decideTransportRemoval(ride, true)).toEqual({
      allowed: true,
      notices: [
        null,
        {
          userId: "u2",
          applicationId: "a2",
          type: "REQUEST",
          kind: "TRANSPORT_REMOVED",
          params: {
            eventName: "Summer camp",
            participantName: "Robin",
            termId: "t1",
            termStartsOn: "2027-07-12",
            termEndsOn: "2027-07-18",
          },
        },
      ],
    })
  })

  it.each([
    [null, "  "],
    ["Climbing", "Climbing"],
    ["Letní tábor", "Letní  tábor"],
    ["  Letní\t tábor ", "Letní tábor"],
  ])("includes the stable number when dates and name (%s) coincide", (termName, otherName) => {
    const result = decideTransportRemoval(
      { ...ride, termName, otherTermNamesOnSameDates: [otherName] },
      true,
    )
    expect(result).toMatchObject({
      allowed: true,
      notices: [null, { params: { termId: "t1", termNumber: 7 } }],
    })
  })

  it("allows an unused ride to be removed without confirmation or notifications", () => {
    expect(decideTransportRemoval({ ...ride, participants: [] }, false)).toEqual({
      allowed: true,
      notices: [],
    })
  })
})
