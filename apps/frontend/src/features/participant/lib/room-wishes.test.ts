import { describe, expect, it } from "vitest"

import { toNameFields, toWishes } from "@/features/participant/lib/room-wishes"

describe("room wishes", () => {
  it("fills three fields with what is saved", () => {
    expect(toNameFields(["Eva"])).toEqual(["Eva", "", ""])
  })

  it("sends only the typed names, trimmed", () => {
    expect(toWishes([" Eva ", "  ", "Jan"])).toEqual(["Eva", "Jan"])
  })
})
