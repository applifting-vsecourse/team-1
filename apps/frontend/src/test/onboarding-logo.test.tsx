import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router"
import { act, cleanup, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { authKeys } from "@/lib/auth-keys"
import { routeTree } from "@/routeTree.gen"

const auth = vi.hoisted(() => ({
  isSignedIn: false,
  getSession: vi.fn(),
  signOut: vi.fn(),
}))
vi.mock("@/features/auth/lib/auth-client", () => ({ authClient: auth }))
// An organizer without an organization.
vi.mock("@/lib/api-client", () => ({
  api: { get: () => ({ json: () => Promise.resolve({ organizations: [] }) }) },
}))
vi.mock("@/hooks/useTheme", () => ({ useTheme: () => ({ theme: "light", setTheme: vi.fn() }) }))

const LANDING = /Registrations for events with multiple terms/
const ONBOARDING = "Create an organization"

async function renderAt(path: string) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: [path] }),
    context: { queryClient },
  })
  await router.load()
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return { router, queryClient }
}

const clickHeaderLogo = () =>
  userEvent.click(within(screen.getByRole("banner")).getByRole("link", { name: "togena" }))

beforeEach(() => {
  auth.getSession.mockImplementation(() =>
    Promise.resolve({
      data: auth.isSignedIn
        ? {
            user: {
              id: "u1",
              email: "u@example.com",
              name: "U",
              accountType: "ORGANIZER",
              mustSetPassword: false,
              locale: "en",
            },
          }
        : null,
      error: null,
    }),
  )
  auth.signOut.mockImplementation(() => {
    auth.isSignedIn = false
    return Promise.resolve({ error: null })
  })
})
afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

describe("logo in the organizer registration (#859)", () => {
  it("opens the landing from onboarding; the next sign-in returns to onboarding", async () => {
    auth.isSignedIn = true
    const { router, queryClient } = await renderAt("/organizer/onboarding")
    await screen.findByRole("heading", { name: ONBOARDING })

    await clickHeaderLogo()

    expect(await screen.findByText(LANDING)).toBeInTheDocument()
    expect(router.state.location.pathname).toBe("/")
    expect(auth.signOut).toHaveBeenCalledOnce()

    auth.isSignedIn = true
    queryClient.removeQueries({ queryKey: authKeys.session() })
    await act(() => router.navigate({ to: "/organizer/events" }))

    expect(await screen.findByRole("heading", { name: ONBOARDING })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe("/organizer/onboarding")
  })

  it("stays a plain link for a visitor", async () => {
    auth.isSignedIn = false
    await renderAt("/organizer/register")

    await clickHeaderLogo()

    expect(await screen.findByText(LANDING)).toBeInTheDocument()
    expect(auth.signOut).not.toHaveBeenCalled()
  })
})
