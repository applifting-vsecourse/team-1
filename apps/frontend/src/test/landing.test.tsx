import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import {
  createMemoryHistory,
  createRootRouteWithContext,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router"
import { cleanup, render, screen, within } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { authKeys } from "@/lib/auth-keys"
import { Route } from "@/routes/index"

vi.mock("@/hooks/useTheme", () => ({ useTheme: () => ({ theme: "light", setTheme: vi.fn() }) }))

function renderLanding() {
  const queryClient = new QueryClient()
  queryClient.setQueryData(authKeys.session(), null)
  const root = createRootRouteWithContext<{ queryClient: QueryClient }>()()
  const landing = createRoute({
    getParentRoute: () => root,
    path: "/",
    component: Route.options.component,
  })
  const router = createRouter({
    routeTree: root.addChildren([landing]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
    context: { queryClient },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
}

const heroOf = async () => (await screen.findByRole("heading", { level: 1 })).closest("section")!

afterEach(() => cleanup())

describe("landing", () => {
  it("has the hero, the features and the closing section, and nothing else", async () => {
    renderLanding()

    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Registrations for events with multiple terms without the chaos",
      }),
    ).toBeVisible()
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "What you can do in Togena",
      "Ready to list your first event?",
    ])
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
      "Confirmation and waitlist",
      "Applications for several terms",
      "Capacity by rooms",
      "Payment overview",
    ])
    expect(screen.queryByText("For every kind of event")).not.toBeInTheDocument()
  })

  it("has no catalog button in the features, not even at Confirmation and waitlist (#751, point 3)", async () => {
    renderLanding()
    const features = (
      await screen.findByRole("heading", { level: 2, name: "What you can do in Togena" })
    ).closest("section")!

    expect(within(features).queryAllByRole("link")).toHaveLength(0)
    expect(screen.queryByRole("link", { name: "Browse events" })).not.toBeInTheDocument()
  })

  it("leads organizers to registration and applicants to the catalog, in the hero and again at the end", async () => {
    renderLanding()
    const hero = await heroOf()

    expect(within(hero).getByRole("link", { name: "Create an event" })).toHaveAttribute(
      "href",
      "/organizer/register",
    )
    expect(within(hero).getByRole("link", { name: "Find an event" })).toHaveAttribute(
      "href",
      "/catalog",
    )
    expect(within(hero).getByText("You apply without creating an account.")).toBeVisible()
    expect(screen.getAllByRole("link", { name: "Create an event" })).toHaveLength(2)
    expect(screen.getAllByRole("link", { name: "Find an event" })).toHaveLength(2)
    expect(screen.getAllByText("You apply without creating an account.")).toHaveLength(2)
  })

  it("has the public header with Sign in, and no My applications anywhere", async () => {
    renderLanding()
    await heroOf()

    expect(
      within(screen.getByRole("banner")).getByRole("link", { name: "Sign in" }),
    ).toHaveAttribute("href", "/participant/login")
    expect(screen.queryByRole("link", { name: "My applications" })).not.toBeInTheDocument()
  })

  it("ends with the full public footer", async () => {
    renderLanding()
    await heroOf()

    expect(
      within(screen.getByRole("contentinfo")).getByRole("navigation", {
        name: "For participants",
      }),
    ).toBeInTheDocument()
  })
})
