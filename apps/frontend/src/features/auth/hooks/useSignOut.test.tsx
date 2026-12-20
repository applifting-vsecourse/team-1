import type { ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, renderHook, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { ROUTES } from "@/app/routes"
import { authKeys } from "@/lib/auth-keys"
import { notify } from "@/lib/notify"

import { useSignOut } from "@/features/auth/hooks/useSignOut"

const { signOut, navigate, blockers } = vi.hoisted(() => ({
  signOut: vi.fn(),
  navigate: vi.fn(),
  blockers: [] as { blockerFn: ReturnType<typeof vi.fn> }[],
}))

vi.mock("@/features/auth/lib/auth-client", () => ({ authClient: { signOut } }))
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => navigate,
  useRouter: () => ({
    buildLocation: () => ({}),
    history: { location: {}, _getBlockers: () => blockers },
  }),
}))

describe("useSignOut", () => {
  beforeEach(() => {
    signOut.mockReset()
    navigate.mockReset()
    blockers.length = 0
  })

  it("keeps the session while the user keeps editing a page with unsaved changes", async () => {
    blockers.push({ blockerFn: vi.fn(() => Promise.resolve(true)) })
    const queryClient = new QueryClient()
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    )
    const { result } = renderHook(() => useSignOut(), { wrapper })

    act(() => {
      result.current.mutate()
    })

    await waitFor(() => expect(blockers[0]?.blockerFn).toHaveBeenCalled())
    await act(() => Promise.resolve())
    expect(signOut).not.toHaveBeenCalled()
    expect(navigate).not.toHaveBeenCalled()
  })

  it("ends the session, forgets the cached account and leaves the area", async () => {
    signOut.mockResolvedValue({ error: null })
    const queryClient = new QueryClient()
    queryClient.setQueryData(authKeys.session(), { user: { id: "u1" } })
    queryClient.setQueryData(["secret"], "organizer data")
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    )
    const { result } = renderHook(() => useSignOut(), { wrapper })

    act(() => {
      result.current.mutate()
    })

    await waitFor(() =>
      expect(navigate).toHaveBeenCalledWith({ to: ROUTES.home, ignoreBlocker: true }),
    )
    expect(signOut).toHaveBeenCalledOnce()
    expect(queryClient.getQueryData(authKeys.session())).toBeNull()
    expect(queryClient.getQueryData(["secret"])).toBeUndefined()
  })

  it("stays put when the server refuses to end the session", async () => {
    signOut.mockResolvedValue({ error: { message: "boom" } })
    const queryClient = new QueryClient()
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    )
    const { result } = renderHook(() => useSignOut(), { wrapper })

    act(() => {
      result.current.mutate()
    })

    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(navigate).not.toHaveBeenCalled()
  })

  it("tells the user with an error toast when signing out fails", async () => {
    signOut.mockResolvedValue({ error: { message: "boom" } })
    const error = vi.spyOn(notify, "error").mockReturnValue("id")
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>
    )
    const { result } = renderHook(() => useSignOut(), { wrapper })

    act(() => {
      result.current.mutate()
    })

    await waitFor(() =>
      expect(error).toHaveBeenCalledWith("Could not sign out", "Please try again."),
    )
    error.mockRestore()
  })
})
