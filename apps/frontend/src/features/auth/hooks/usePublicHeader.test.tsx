import { renderHook } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import type { SessionUser } from "@/features/auth/api/authSessionQueryOptions"
import { usePublicHeader } from "@/features/auth/hooks/usePublicHeader"

const session = vi.hoisted(() => ({
  current: { user: null as Pick<SessionUser, "accountType"> | null, isPending: false },
}))
vi.mock("@/features/auth/hooks/useSession", () => ({ useSession: () => session.current }))

describe("usePublicHeader", () => {
  beforeEach(() => {
    session.current = { user: null, isPending: false }
  })

  it.each([
    ["signed out", null, true],
    ["a participant", "PARTICIPANT", true],
    ["an organizer", "ORGANIZER", false],
  ] as const)("for %s (%s) decides For organizers", (_, accountType, isShown) => {
    session.current = { user: accountType ? { accountType } : null, isPending: false }
    const { result } = renderHook(() => usePublicHeader())
    expect(result.current.hasOrganizersLink).toBe(isShown)
    expect(result.current.headerAction).toBeTruthy()
  })

  it("hides For organizers while the session loads, so it never flashes for an organizer", () => {
    session.current = { user: null, isPending: true }
    const { result } = renderHook(() => usePublicHeader())
    expect(result.current.hasOrganizersLink).toBe(false)
  })
})
