import { MAX_TERM_NUMBER } from "@/modules/applications/domain/variable-symbol"
import {
  firstNewTermNumber,
  planTermDuplication,
  priceSelectionError,
  TermDuplicationSource,
} from "./term-batch"

const cancelledAt = new Date("2027-01-01")
const active = { cancelledAt: null }
const cancelled = { cancelledAt }
const room = { name: "A", capacity: 4, gender: null, individual: false, extraBeds: 2 }
const source: TermDuplicationSource = { ...active, roomMode: "SHARED", rooms: [room] }

describe("firstNewTermNumber", () => {
  it("starts at one and allocates a group only if it all fits", () => {
    expect(firstNewTermNumber(0, 100)).toBe(1)
    expect(firstNewTermNumber(MAX_TERM_NUMBER - 2, 2)).toBe(MAX_TERM_NUMBER - 1)
    expect(firstNewTermNumber(MAX_TERM_NUMBER - 1, 2)).toBeNull()
  })
})

describe("planTermDuplication", () => {
  it("rejects missing and cancelled source terms", () => {
    expect(planTermDuplication(null, true)).toEqual({ error: "FORBIDDEN" })
    expect(planTermDuplication({ ...source, ...cancelled }, true)).toEqual({
      error: "TERM_CANCELLED",
    })
  })

  it("copies the room setup and only includes extra beds when requested", () => {
    expect(planTermDuplication(source, false)).toEqual({
      roomSetup: { roomMode: "SHARED", rooms: [{ ...room, extraBeds: 0 }] },
    })
    expect(planTermDuplication(source, true)).toEqual({
      roomSetup: { roomMode: "SHARED", rooms: [room] },
    })
  })
})

describe("priceSelectionError", () => {
  it("returns forbidden for an incomplete selection before considering cancellations", () => {
    expect(priceSelectionError([cancelled], 2)).toBe("FORBIDDEN")
  })

  it("rejects a complete selection with any cancelled term and accepts active terms", () => {
    expect(priceSelectionError([active, cancelled], 2)).toBe("TERM_CANCELLED")
    expect(priceSelectionError([active, active], 2)).toBeNull()
  })
})
