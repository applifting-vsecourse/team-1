import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
  useBlocker,
} from "@tanstack/react-router"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { useSignOut } from "@/features/auth/hooks/useSignOut"

const { signOut } = vi.hoisted(() => ({ signOut: vi.fn() }))
vi.mock("@/features/auth/lib/auth-client", () => ({ authClient: { signOut } }))

// A page with unsaved changes, like the forms that guard leaving, next to the sign-out of the menu.
function Page() {
  const blocker = useBlocker({
    shouldBlockFn: ({ current, next }) => current.pathname !== next.pathname,
    withResolver: true,
  })
  const { mutate } = useSignOut({ to: "/landing" })
  return (
    <>
      <button onClick={() => mutate()}>Sign out</button>
      {blocker.status === "blocked" && (
        <>
          <button onClick={blocker.reset}>Keep editing</button>
          <button onClick={blocker.proceed}>Discard</button>
        </>
      )}
    </>
  )
}

describe("useSignOut with a page that guards leaving", () => {
  beforeEach(() => signOut.mockReset().mockResolvedValue({ error: null }))

  it("asks before the session ends and signs out only after the user discards", async () => {
    const root = createRootRoute()
    const router = createRouter({
      routeTree: root.addChildren([
        createRoute({ getParentRoute: () => root, path: "/", component: Page }),
        createRoute({
          getParentRoute: () => root,
          path: "/landing",
          component: () => <p>Landing</p>,
        }),
      ]),
      history: createMemoryHistory({ initialEntries: ["/"] }),
    })
    render(
      <QueryClientProvider client={new QueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    )
    const user = userEvent.setup()

    await user.click(await screen.findByRole("button", { name: "Sign out" }))
    await user.click(await screen.findByRole("button", { name: "Keep editing" }))
    expect(signOut).not.toHaveBeenCalled()

    await user.click(screen.getByRole("button", { name: "Sign out" }))
    await user.click(await screen.findByRole("button", { name: "Discard" }))
    expect(await screen.findByText("Landing")).toBeInTheDocument()
    expect(signOut).toHaveBeenCalledOnce()
  })
})
