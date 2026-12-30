import { planRoomRemoval, RoomForRemoval } from "@/modules/events/domain/room-removal"

const room = (id: string, changes: Partial<RoomForRemoval> = {}): RoomForRemoval => ({
  id,
  name: id,
  isLocked: false,
  assignmentCount: 0,
  capacity: 4,
  extraBeds: 0,
  ...changes,
})

describe("planRoomRemoval", () => {
  it("counts standard and extra beds only in the rooms it can delete", () => {
    expect(
      planRoomRemoval(
        [room("empty", { extraBeds: 2 }), room("confirmed", { isLocked: true })],
        ["confirmed"],
      ),
    ).toEqual({ deletable: ["empty", "confirmed"], deletedBeds: 10, skipped: [] })
  })

  it("keeps an occupied room even when its lock was confirmed", () => {
    expect(
      planRoomRemoval([room("occupied", { isLocked: true, assignmentCount: 1 })], ["occupied"]),
    ).toEqual({
      deletable: [],
      deletedBeds: 0,
      skipped: [{ id: "occupied", name: "occupied", reason: "OCCUPIED" }],
    })
  })

  it("keeps an empty locked room until its deletion is explicitly confirmed", () => {
    expect(planRoomRemoval([room("newly locked", { isLocked: true })], ["different room"])).toEqual(
      {
        deletable: [],
        deletedBeds: 0,
        skipped: [{ id: "newly locked", name: "newly locked", reason: "LOCKED" }],
      },
    )
  })
})
