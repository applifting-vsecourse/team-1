import { decideTeamBed, type TeamBedRoom } from "./team-bed"

const room = (overrides: Partial<TeamBedRoom> = {}): TeamBedRoom => ({
  gender: "FEMALE",
  individual: false,
  isLocked: false,
  freeBeds: 2,
  ...overrides,
})
const free = (FEMALE: number, MALE: number) => ({ FEMALE, MALE })

describe("decideTeamBed", () => {
  it("asks for confirmation when the room itself is full although the pool has beds", () => {
    const input = { room: room({ freeBeds: 0 }), freeWithoutMember: free(3, 3) }
    expect(decideTeamBed({ ...input, isOverCapacityConfirmed: false })).toEqual({
      error: "TEAM_BED_OVER_CAPACITY",
    })
    expect(decideTeamBed({ ...input, isOverCapacityConfirmed: true })).toEqual({ ok: true })
  })

  it("takes a bed while the room's pool has a free one", () => {
    expect(
      decideTeamBed({
        room: room(),
        freeWithoutMember: free(1, 0),
        isOverCapacityConfirmed: false,
      }),
    ).toEqual({ ok: true })
  })

  it("asks to confirm the warning when the last free bed of the pool is gone", () => {
    const input = { room: room(), freeWithoutMember: free(0, 5) }
    expect(decideTeamBed({ ...input, isOverCapacityConfirmed: false })).toEqual({
      error: "TEAM_BED_OVER_CAPACITY",
    })
    expect(decideTeamBed({ ...input, isOverCapacityConfirmed: true })).toEqual({ ok: true })
  })

  it("looks at the room's own gender, not the member's", () => {
    expect(
      decideTeamBed({
        room: room({ gender: "MALE" }),
        freeWithoutMember: free(0, 2),
        isOverCapacityConfirmed: false,
      }),
    ).toEqual({ ok: true })
  })

  it("uses the one shared pool when the room has no gender", () => {
    expect(
      decideTeamBed({
        room: room({ gender: null }),
        freeWithoutMember: free(0, 0),
        isOverCapacityConfirmed: false,
      }),
    ).toEqual({ error: "TEAM_BED_OVER_CAPACITY" })
  })

  it("never warns about an individual room, whose beds are outside the capacity", () => {
    expect(
      decideTeamBed({
        room: room({ gender: null, individual: true }),
        freeWithoutMember: free(-3, -3),
        isOverCapacityConfirmed: false,
      }),
    ).toEqual({ ok: true })
  })

  it("leaves a locked room alone", () => {
    expect(
      decideTeamBed({
        room: room({ isLocked: true }),
        freeWithoutMember: free(9, 9),
        isOverCapacityConfirmed: true,
      }),
    ).toEqual({ error: "ROOM_LOCKED" })
  })
})
