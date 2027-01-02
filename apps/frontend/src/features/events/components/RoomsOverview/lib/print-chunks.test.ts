import { describe, expect, it } from "vitest"

import { chunkBeds } from "./print-chunks"
import type { OverviewBed } from "./room-overview"

const beds = (count: number): OverviewBed[] =>
  Array.from({ length: count }, () => ({ kind: "free", isExtra: false }))

describe("chunkBeds", () => {
  it("keeps a room of 20 beds in one piece", () => {
    expect(chunkBeds(beds(20)).map((chunk) => chunk.length)).toEqual([20])
  })

  it("splits a longer room and leaves the rest to the last piece", () => {
    expect(chunkBeds(beds(45)).map((chunk) => chunk.length)).toEqual([20, 20, 5])
  })

  it("gives a room without beds one empty piece, so its header is printed", () => {
    expect(chunkBeds([])).toEqual([[]])
  })
})
