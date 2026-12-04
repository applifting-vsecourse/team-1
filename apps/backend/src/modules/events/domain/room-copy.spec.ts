import { planRoomCopy, RoomCopyTerm } from "@/modules/events/domain/room-copy"

const source: RoomCopyTerm = {
  id: "source",
  roomMode: "GENDERED",
  rooms: [
    { name: "A", capacity: 4, extraBeds: 2, gender: "FEMALE", individual: false },
    { name: "B", capacity: 3, extraBeds: 1, gender: null, individual: true },
  ],
}
const target: RoomCopyTerm = { id: "target", roomMode: "GENDERED", rooms: [] }

describe("planRoomCopy", () => {
  it.each([false, true])("applies the extra-bed choice (%s) to independent copies", (include) => {
    const plan = planRoomCopy(target, source, "ADD", include)
    expect(plan).toEqual({
      kind: "COPY",
      replaceExisting: false,
      rooms: [
        { ...source.rooms[0], extraBeds: include ? 2 : 0 },
        { ...source.rooms[1], extraBeds: include ? 1 : 0 },
      ],
    })
    expect(source.rooms.map(({ extraBeds }) => extraBeds)).toEqual([2, 1])
  })

  it("reports case-insensitive collisions only when adding rooms", () => {
    const occupied: RoomCopyTerm = {
      ...target,
      rooms: [{ name: "a", capacity: 2, extraBeds: 0, gender: "FEMALE", individual: false }],
    }
    expect(planRoomCopy(occupied, source, "ADD", false)).toEqual({
      kind: "NAME_COLLISION",
      names: ["A"],
    })
    expect(planRoomCopy(occupied, source, "REPLACE", true)).toEqual({
      kind: "COPY",
      replaceExisting: true,
      rooms: source.rooms,
    })
  })

  it.each([target, { ...source, roomMode: "SHARED" }, { ...source, rooms: [] }] as RoomCopyTerm[])(
    "rejects an invalid source",
    (invalid) => {
      expect(planRoomCopy(target, invalid, "ADD", true)).toEqual({ kind: "INVALID_SOURCE" })
    },
  )
})
