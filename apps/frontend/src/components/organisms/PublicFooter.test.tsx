import type { ReactNode } from "react"
import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router"
import { render, screen, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import "@/i18n"

import { PublicFooter } from "@/components/organisms/PublicFooter"

const renderInRouter = (ui: ReactNode) => {
  const router = createRouter({
    routeTree: createRootRoute({ component: () => ui }),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  })
  render(<RouterProvider router={router} />)
}

describe("PublicFooter", () => {
  it("leads participants to the catalog and the sign-in, organizers to registration and their sign-in", async () => {
    renderInRouter(<PublicFooter />)

    const participants = await screen.findByRole("navigation", { name: "For participants" })
    expect(within(participants).getByRole("link", { name: "Event catalog" })).toHaveAttribute(
      "href",
      "/catalog",
    )
    expect(within(participants).getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/participant/login",
    )
    const organizers = screen.getByRole("navigation", { name: "For organizers" })
    expect(within(organizers).getByRole("link", { name: "Create an account" })).toHaveAttribute(
      "href",
      "/organizer/register",
    )
    expect(within(organizers).getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/organizer/login",
    )
    expect(within(organizers).getByRole("link", { name: "Pricing" })).toHaveAttribute(
      "href",
      "/pricing",
    )
  })

  it("links the privacy policy under the tagline", async () => {
    renderInRouter(<PublicFooter />)

    expect(await screen.findByRole("link", { name: "Privacy policy" })).toHaveAttribute(
      "href",
      "/privacy-policy",
    )
  })

  it("offers language and appearance in the mobile footer when requested", async () => {
    renderInRouter(<PublicFooter hasMobilePreferences />)
    const footer = within(await screen.findByRole("contentinfo"))
    expect(footer.getByRole("button", { name: "Change language" })).toBeInTheDocument()
    expect(footer.getByRole("radiogroup", { name: "Appearance" })).toBeInTheDocument()
  })

  it("minimal: only the signature", async () => {
    renderInRouter(<PublicFooter isMinimal />)

    expect(await screen.findByText("Togena · Managing multi-term events")).toBeInTheDocument()
    expect(screen.queryByRole("group", { name: "Language and appearance" })).not.toBeInTheDocument()
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument()
    expect(screen.queryByRole("link")).not.toBeInTheDocument()
  })
})
