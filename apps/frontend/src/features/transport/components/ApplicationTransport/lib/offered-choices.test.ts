import { describe, expect, it } from "vitest"

import type { ApplicationTransport } from "@/features/transport/api/transport"
import { keepOfferedChoices } from "@/features/transport/components/ApplicationTransport/lib/offered-choices"

const terms = [{ termId: "t1", options: [{ id: "bus" }] }] as ApplicationTransport["terms"]

describe("keepOfferedChoices", () => {
  it("drops a transport or a term that is no longer offered", () => {
    expect(keepOfferedChoices({ t1: "bus", t2: "bus" }, terms)).toEqual({ t1: "bus" })
    expect(keepOfferedChoices({ t1: "train" }, terms)).toEqual({})
  })
})
