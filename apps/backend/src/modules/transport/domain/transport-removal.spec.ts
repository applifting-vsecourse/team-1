import { decideTransportRemoval, type TransportRemoval } from "./transport-removal"

const robin = {
  transportId: "own",
  applicationId: "a2",
  applicationNumber: 2,
  userId: "u2",
  name: "Robin",
}

const ride: TransportRemoval = {
  id: "own",
  kind: "OWN",
  name: "",
  departurePlace: null,
  departureAt: null,
  eventName: "Summer camp",
  termId: "t1",
  termNumber: 7,
  termName: null,
  hasSameDatesAsAnotherTerm: false,
  startsOn: "2027-07-12",
  endsOn: "2027-07-18",
  termParticipants: [
    { ...robin, applicationId: "a1", applicationNumber: 1, userId: null, name: "Alex" },
    robin,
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

  it.each([null, "Termín 7", "  Letní\t tábor "])(
    "includes the stable number for any name (%s) when dates coincide",
    (termName) => {
      const result = decideTransportRemoval(
        { ...ride, termName, hasSameDatesAsAnotherTerm: true },
        true,
      )
      expect(result).toMatchObject({
        allowed: true,
        notices: [null, { params: { termId: "t1", termNumber: 7 } }],
      })
    },
  )

  it("preserves the place and instant of departure for a scheduled ride", () => {
    const result = decideTransportRemoval(
      {
        ...ride,
        kind: "SCHEDULED",
        name: "Bus",
        departurePlace: "Praha",
        departureAt: new Date("2027-07-12T08:30:00+02:00"),
      },
      true,
    )
    expect(result).toMatchObject({
      notices: [
        null,
        {
          params: {
            transportName: "Bus",
            departurePlace: "Praha",
            departureAt: "2027-07-12T06:30:00.000Z",
          },
        },
      ],
    })
  })

  it("distinguishes namesakes only within an account, even if they chose different rides", () => {
    const termParticipants = [
      { ...robin, name: "Jan Novák" },
      {
        ...robin,
        applicationId: "a3",
        applicationNumber: 3,
        name: "JAN  NOVAK",
        transportId: "bus",
      },
      { ...robin, applicationId: "a4", applicationNumber: 4, name: "Jan Novák", userId: "u4" },
    ]
    expect(decideTransportRemoval({ ...ride, termParticipants }, false)).toEqual({
      allowed: false,
      count: 2,
    })
    const result = decideTransportRemoval({ ...ride, termParticipants }, true)
    expect(result).toMatchObject({
      notices: [
        { userId: "u2", params: { applicationCode: "SC-0002" } },
        {
          userId: "u4",
          params: expect.not.objectContaining({ applicationCode: expect.any(String) }),
        },
      ],
    })
  })

  it("allows an unused ride to be removed without confirmation or notifications", () => {
    expect(
      decideTransportRemoval(
        { ...ride, termParticipants: [{ ...robin, transportId: null }] },
        false,
      ),
    ).toEqual({
      allowed: true,
      notices: [],
    })
  })
})
