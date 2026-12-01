import type { ReactNode } from "react"
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router"
import { render, screen, within } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import "@/i18n"

import { PublicLayout } from "@/components/templates/PublicLayout"

vi.mock("@/hooks/useTheme", () => ({ useTheme: () => ({ theme: "light", setTheme: vi.fn() }) }))

const renderInRouter = (ui: ReactNode) => {
  const router = createRouter({
    routeTree: createRootRoute({ component: () => ui }),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  })
  render(<RouterProvider router={router} />)
}

describe("PublicLayout", () => {
  it("without a header action the header offers Sign in", async () => {
    renderInRouter(<PublicLayout>Content</PublicLayout>)

    const banner = await screen.findByRole("banner")
    expect(within(banner).getByRole("link", { name: "Sign in" })).toBeInTheDocument()
    expect(screen.getByText("Content")).toBeInTheDocument()
    expect(within(banner).getByRole("link", { name: "For organizers" })).toBeInTheDocument()
  })

  it("puts the header action in the place of Sign in", async () => {
    renderInRouter(
      <PublicLayout headerAction={<a href="/organizer">My events</a>}>Content</PublicLayout>,
    )

    const banner = await screen.findByRole("banner")
    expect(within(banner).getByRole("link", { name: "My events" })).toHaveAttribute(
      "href",
      "/organizer",
    )
    expect(within(banner).queryByRole("link", { name: "Sign in" })).not.toBeInTheDocument()
  })

  it("keeps For organizers by default and drops it for a signed-in organizer", async () => {
    renderInRouter(<PublicLayout hasOrganizersLink={false}>Content</PublicLayout>)

    const banner = await screen.findByRole("banner")
    expect(within(banner).queryByRole("link", { name: "For organizers" })).not.toBeInTheDocument()
    expect(within(banner).getByRole("link", { name: "Event catalog" })).toBeInTheDocument()
  })
})
