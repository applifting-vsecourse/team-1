import { describe, expect, it } from "vitest"

import type { RoomWarning } from "@/features/events/api/room-assignments"

import { openWarningKinds, warningsOfRoom } from "./room-warnings"

const warning = (part: Partial<RoomWarning>): RoomWarning => ({
  kind: "OVERCROWDED",
  roomId: "r1",
  applicationTermId: null,
  acknowledged: false,
  note: null,
  acknowledgedBy: null,
  acknowledgedAt: null,
  ...part,
})

describe("room warnings", () => {
  it("keeps the warnings of one room in their order", () => {
    const mixed = warning({ kind: "MIXED_GENDER" })
    const overcrowded = warning({})
    expect(warningsOfRoom([mixed, warning({ roomId: "r2" }), overcrowded], "r1")).toEqual([
      mixed,
      overcrowded,
    ])
  })

  it("marks a room only with the kinds nobody has confirmed", () => {
    expect(
      openWarningKinds([warning({ kind: "MIXED_GENDER", acknowledged: true }), warning({})]),
    ).toEqual(["OVERCROWDED"])
  })
})
