import { decideTeamBed } from "./team-bed"

describe("decideTeamBed", () => {
  it.each([
    { freeBeds: 0, exceedsTermCapacity: false },
    { freeBeds: 2, exceedsTermCapacity: true },
  ])("requires confirmation if the room or term would be over capacity (%j)", (input) => {
    expect(decideTeamBed({ ...input, isOverCapacityConfirmed: false })).toEqual({
      error: "TEAM_BED_OVER_CAPACITY",
    })
    expect(decideTeamBed({ ...input, isOverCapacityConfirmed: true })).toEqual({ ok: true })
  })

  it("allows an assignment when both the room and term have a free place", () => {
    expect(
      decideTeamBed({ freeBeds: 1, exceedsTermCapacity: false, isOverCapacityConfirmed: false }),
    ).toEqual({ ok: true })
  })
})
