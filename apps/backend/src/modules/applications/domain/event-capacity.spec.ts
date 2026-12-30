import type { Gender } from "@/shared/domain/gender"
import { exceedsTermCapacityForTeamBed } from "./capacity"
import { CapacitySnapshot, computeEventCapacity, type TermCapacitySource } from "./event-capacity"

const rooms = (count: number, gender: "FEMALE" | "MALE" | null, capacity = 5) =>
  Array.from({ length: count }, () => ({ gender, capacity, extraBeds: 0 }))

describe("computeEventCapacity", () => {
  const snapshot: CapacitySnapshot = {
    terms: [
      {
        id: "first",
        roomMode: "GENDERED",
        rooms: [
          { gender: "FEMALE", capacity: 2, extraBeds: 0 },
          { gender: "MALE", capacity: 3, extraBeds: 0 },
        ],
        confirmed: [{ gender: "FEMALE" }, { gender: "FEMALE" }, { gender: "MALE" }],
      },
      {
        id: "second",
        roomMode: "GENDERED",
        rooms: [
          { gender: "FEMALE", capacity: 2, extraBeds: 0 },
          { gender: "MALE", capacity: 3, extraBeds: 0 },
        ],
        confirmed: [],
      },
    ],
  }

  it("computes each term from its own rooms and subtracts only its confirmations", () => {
    expect(computeEventCapacity(snapshot)).toEqual([
      {
        termId: "first",
        roomMode: "GENDERED",
        capacity: { FEMALE: 2, MALE: 3 },
        freePlaces: { FEMALE: 0, MALE: 2 },
        teamBeds: 0,
      },
      {
        termId: "second",
        roomMode: "GENDERED",
        capacity: { FEMALE: 2, MALE: 3 },
        freePlaces: { FEMALE: 2, MALE: 3 },
        teamBeds: 0,
      },
    ])
  })

  it("10 + 10 rooms of 5 beds hold 50 + 50, not 52 + 48", () => {
    const [term] = computeEventCapacity({
      terms: [
        {
          id: "t",
          roomMode: "GENDERED",
          rooms: [...rooms(10, "FEMALE"), ...rooms(10, "MALE")],
          confirmed: [],
        },
      ],
    })
    expect(term.capacity).toEqual({ FEMALE: 50, MALE: 50 })
    expect(term.freePlaces).toEqual({ FEMALE: 50, MALE: 50 })
  })

  it("does not let a change of rooms in one term touch another term", () => {
    const changed: CapacitySnapshot = {
      terms: [
        { ...snapshot.terms[0], rooms: [{ gender: "MALE", capacity: 5, extraBeds: 0 }] },
        snapshot.terms[1],
      ],
    }
    const [first, second] = computeEventCapacity(changed)
    expect(first.capacity).toEqual({ FEMALE: 0, MALE: 5 })
    expect(first.freePlaces).toEqual({ FEMALE: -2, MALE: 4 })
    expect(second).toEqual(computeEventCapacity(snapshot)[1])
  })

  it("lets two terms of one event differ in rooms and in mode", () => {
    const [gendered, shared] = computeEventCapacity({
      terms: [
        { id: "g", roomMode: "GENDERED", rooms: rooms(2, "FEMALE"), confirmed: [] },
        {
          id: "s",
          roomMode: "SHARED",
          rooms: rooms(3, null, 4),
          confirmed: [{ gender: "FEMALE" }, { gender: "MALE" }],
        },
      ],
    })
    expect(gendered.capacity).toEqual({ FEMALE: 10, MALE: 0 })
    expect(shared.roomMode).toBe("SHARED")
    expect(shared.capacity).toEqual({ FEMALE: 12, MALE: 12 })
    expect(shared.freePlaces).toEqual({ FEMALE: 10, MALE: 10 })
  })

  it("returns no terms for an empty event and zero capacity for a term without rooms", () => {
    expect(computeEventCapacity({ terms: [] })).toEqual([])
    const [term] = computeEventCapacity({ terms: [{ ...snapshot.terms[0], rooms: [] }] })
    expect(term.capacity).toEqual({ FEMALE: 0, MALE: 0 })
    expect(term.freePlaces).toEqual({ FEMALE: -2, MALE: -1 })
  })
})

describe("computeEventCapacity with the organizing team", () => {
  const team = { applicationTerm: null, teamMemberTerm: {} }
  const termWith = (rooms: TermCapacitySource["rooms"], confirmed: Gender[] = []) =>
    computeEventCapacity({
      terms: [
        {
          id: "t",
          roomMode: rooms.some((room) => room.gender === null && !room.individual)
            ? "SHARED"
            : "GENDERED",
          rooms,
          confirmed: confirmed.map((gender) => ({ gender })),
        },
      ],
    })[0]!

  it("takes a team bed off the free beds of the room's gender and nothing else", () => {
    const term = termWith(
      [
        { gender: "FEMALE", capacity: 4, extraBeds: 0, assignments: [team, team] },
        { gender: "MALE", capacity: 3, extraBeds: 0 },
      ],
      ["FEMALE"],
    )
    expect(term.capacity).toEqual({ FEMALE: 4, MALE: 3 })
    expect(term.freePlaces).toEqual({ FEMALE: 1, MALE: 3 })
    expect(term.teamBeds).toBe(2)
  })

  it("takes it off the one shared pool when the rooms have no gender", () => {
    const term = termWith(
      [{ gender: null, capacity: 6, extraBeds: 1, assignments: [team] }],
      ["FEMALE", "MALE"],
    )
    expect(term.freePlaces).toEqual({ FEMALE: 4, MALE: 4 })
  })

  it("does not count a member in an individual room, whose beds are outside the capacity", () => {
    const term = termWith([
      { gender: "FEMALE", capacity: 2, extraBeds: 0 },
      { gender: null, individual: true, capacity: 4, extraBeds: 0, assignments: [team] },
    ])
    expect(term.freePlaces).toEqual({ FEMALE: 2, MALE: 0 })
    expect(term.teamBeds).toBe(0)
  })

  it("does not clamp: a team bed over the capacity shows as a negative number", () => {
    const term = termWith([
      { gender: "FEMALE", capacity: 1, extraBeds: 0, assignments: [team, team] },
    ])
    expect(term.freePlaces.FEMALE).toBe(-1)
  })
})

describe("exceedsTermCapacityForTeamBed", () => {
  const ordinary = { gender: "FEMALE", capacity: 1, extraBeds: 0 } as const
  const individual = { gender: null, individual: true, capacity: 1, extraBeds: 0 } as const
  const shared = { ...ordinary, gender: null }

  it("does not reserve a place in a term pool for an individual room", () => {
    expect(exceedsTermCapacityForTeamBed([ordinary], ["FEMALE"], ordinary, individual)).toBe(false)
  })

  it("requires a new place only when joining a different pool", () => {
    const male = { ...ordinary, gender: "MALE" } as const
    expect(exceedsTermCapacityForTeamBed([ordinary, male], ["FEMALE"], male, ordinary)).toBe(true)
    expect(
      exceedsTermCapacityForTeamBed([ordinary], ["FEMALE", "FEMALE"], ordinary, ordinary),
    ).toBe(false)
    expect(exceedsTermCapacityForTeamBed([shared], ["FEMALE", "MALE"], shared, shared)).toBe(false)
  })

  it("includes the beds taken by confirmed participants in individual rooms", () => {
    const occupiedIndividual = {
      ...individual,
      assignments: [{ applicationTerm: { application: { gender: "FEMALE" as const } } }],
    }
    expect(
      exceedsTermCapacityForTeamBed([ordinary, occupiedIndividual], ["FEMALE"], null, ordinary),
    ).toBe(false)
  })
})
