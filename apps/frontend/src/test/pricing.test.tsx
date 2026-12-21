import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import {
  createMemoryHistory,
  createRootRouteWithContext,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router"
import { render, screen, within } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { authKeys } from "@/lib/auth-keys"
import { Route } from "@/routes/pricing"

vi.mock("@/hooks/useTheme", () => ({ useTheme: () => ({ theme: "light", setTheme: vi.fn() }) }))

describe("pricing", () => {
  it("links the privacy policy in the full footer", async () => {
    const queryClient = new QueryClient()
    queryClient.setQueryData(authKeys.session(), null)
    const root = createRootRouteWithContext<{ queryClient: QueryClient }>()()
    const pricing = createRoute({
      getParentRoute: () => root,
      path: "/pricing",
      component: Route.options.component,
    })
    const router = createRouter({
      routeTree: root.addChildren([pricing]),
      history: createMemoryHistory({ initialEntries: ["/pricing"] }),
      context: { queryClient },
    })
    render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    )

    const footer = within(await screen.findByRole("contentinfo"))
    expect(footer.getByRole("link", { name: "Privacy policy" })).toHaveAttribute(
      "href",
      "/privacy-policy",
    )
  })
})
