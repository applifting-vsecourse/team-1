import { describe, expect, it } from "vitest"

import { toggleId } from "@/features/team/components/TeamMemberDialog/lib/toggle-id"

describe("toggleId", () => {
  it("adds a ticked id to the end and removes an unticked one", () => {
    expect(toggleId(["a"], "b", true)).toEqual(["a", "b"])
    expect(toggleId(["a", "b"], "a", false)).toEqual(["b"])
  })
})
