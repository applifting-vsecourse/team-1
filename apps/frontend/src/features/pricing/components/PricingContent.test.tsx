import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router"
import { render, screen, within } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import "@/i18n"

import { PricingContent } from "@/features/pricing/components/PricingContent"

describe("PricingContent", () => {
  it("shows the required base price, the optional module prices and the total excluding VAT", async () => {
    const router = createRouter({
      routeTree: createRootRoute({ component: PricingContent }),
      history: createMemoryHistory({ initialEntries: ["/"] }),
    })
    render(<RouterProvider router={router} />)

    expect(await screen.findByText(/first event of a new organization/i)).toBeInTheDocument()
    const trial = screen.getByRole("heading", { name: "First event free" })
    expect(
      trial.compareDocumentPosition(screen.getByText("CZK 80")) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy()
    expect(screen.getByText("Total for all four modules, excluding VAT.")).toBeVisible()
    expect(screen.getByText("CZK 0")).toBeInTheDocument()
    expect(screen.getByText("All four modules")).toBeInTheDocument()
    expect(screen.getByText(/Prices exclude VAT./)).toBeInTheDocument()

    for (const [module, price] of [
      ["Base", "CZK 30"],
      ["Payments", "+CZK 15"],
      ["Documents and logistics", "+CZK 15"],
      ["Economics", "+CZK 20"],
      ["All modules", "CZK 80"],
    ] as const) {
      const card = screen.getByRole("heading", { name: module }).closest("[data-slot=card]")
      expect(card).not.toBeNull()
      const moduleCard = within(card as HTMLElement)
      expect(moduleCard.getByText(price)).toBeInTheDocument()
      expect(moduleCard.getByText("per participant")).toBeInTheDocument()
      expect(Boolean(moduleCard.queryByText("Required"))).toBe(module === "Base")
    }
    expect(screen.getByRole("link", { name: "Create an account" })).toHaveAttribute(
      "href",
      "/organizer/register",
    )
  })
})
