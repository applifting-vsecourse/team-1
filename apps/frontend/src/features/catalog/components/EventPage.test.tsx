import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router"
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"

import type { CatalogEventDetail } from "@/features/catalog/api/catalog"
import { EventPage } from "@/features/catalog/components/EventPage"

const event: CatalogEventDetail = {
  publicToken: "tok123",
  name: "Letní kemp Lipno 2027",
  organizationName: "Alpine Collective",
  description: "Týden v přírodě.\n\nPro děti i dospívající.",
  location: "Lipno nad Vltavou",
  contactEmail: "info@alpine.example",
  contactPhone: "+420 000 000 000",
  terms: [
    { id: "t1", name: "1. týden", startsOn: "2027-07-12", endsOn: "2027-07-18", priceCzk: 4900 },
    { id: "t2", name: "2. týden", startsOn: "2027-07-19", endsOn: "2027-07-25", priceCzk: 5600 },
  ],
  hasPhoto: true,
  registrationPaused: false,
}

async function renderPage(detail: CatalogEventDetail) {
  const root = createRootRoute()
  const page = createRoute({
    getParentRoute: () => root,
    path: "/",
    component: () => <EventPage event={detail} />,
  })
  const apply = createRoute({
    getParentRoute: () => root,
    path: "/apply/$token",
    component: () => null,
  })
  const router = createRouter({
    routeTree: root.addChildren([page, apply]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  })
  render(<RouterProvider router={router} />)
  await screen.findByRole("heading", { level: 1 })
}

describe("EventPage", () => {
  it.each([
    {
      scheduledRegistrationAt: "2027-06-01T07:00:00Z",
      registrationScheduleChanged: false,
      title: "Registration opens on 1 Jun 2027 at 09:00",
    },
    {
      scheduledRegistrationAt: "2027-06-08T07:00:00Z",
      registrationScheduleChanged: true,
      title: "Registration has moved to 8 Jun 2027 at 09:00",
    },
    {
      scheduledRegistrationAt: null,
      registrationScheduleChanged: true,
      title: "The registration schedule has changed",
    },
  ])("shows $title without either application action", async ({ title, ...schedule }) => {
    await renderPage({ ...event, ...schedule, registrationLaunchedAt: null })
    expect(screen.getByText(title)).toBeVisible()
    expect(screen.queryByRole("link", { name: "Submit application" })).not.toBeInTheDocument()
  })

  it("shows the event, its terms with prices and the organization contact", async () => {
    await renderPage(event)

    expect(screen.getByRole("heading", { level: 1, name: "Letní kemp Lipno 2027" })).toBeVisible()
    expect(screen.getByText("Týden v přírodě.")).toBeInTheDocument()
    expect(screen.getByText("Pro děti i dospívající.")).toBeInTheDocument()
    expect(screen.getByText("12–18 Jul 2027")).toBeInTheDocument()
    expect(screen.getByText(/CZK 5,600/)).toBeInTheDocument()
    expect(screen.getByText("Lipno nad Vltavou")).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Terms and prices" })).toBeVisible()
    expect(screen.getByText("Organized by")).toBeVisible()
    expect(screen.getByText("Alpine Collective")).toBeVisible()
    expect(screen.getByText("Term")).toBeVisible()
    expect(screen.getByText("Price")).toBeVisible()
    expect(
      screen.getByText("You can apply without registering, for several participants too."),
    ).toBeVisible()
  })

  it("keeps the contact behind a disclosure that shows the e-mail and the phone", async () => {
    await renderPage(event)

    expect(screen.queryByRole("link", { name: "info@alpine.example" })).not.toBeInTheDocument()
    const toggle = screen.getByRole("button", { name: "Show contact" })
    expect(toggle).toHaveAttribute("aria-expanded", "false")

    await userEvent.click(toggle)

    expect(screen.getByRole("button", { name: "Hide contact" })).toHaveAttribute(
      "aria-expanded",
      "true",
    )
    expect(screen.getByRole("link", { name: "info@alpine.example" })).toHaveAttribute(
      "href",
      "mailto:info@alpine.example",
    )
    expect(screen.getByRole("link", { name: "+420 000 000 000" })).toHaveAttribute(
      "href",
      "tel:+420000000000",
    )
  })

  it("offers the application in the card and in the bar with the lowest price", async () => {
    await renderPage(event)

    expect(screen.getAllByRole("link", { name: "Submit application" })).toHaveLength(2)
    expect(screen.getByText("from CZK 4,900")).toBeInTheDocument()
    expect(screen.queryByText(/\/ participant/)).not.toBeInTheDocument()
  })

  it("keeps terms and prices visible and replaces the application actions while paused", async () => {
    await renderPage({ ...event, registrationPaused: true })

    expect(screen.getByRole("heading", { name: "Terms and prices" })).toBeVisible()
    expect(screen.getByText("12–18 Jul 2027")).toBeVisible()
    expect(screen.getByText(/CZK 5,600/)).toBeVisible()
    expect(screen.getByRole("alert")).toHaveTextContent(/^The organizer has paused registration$/)
    expect(screen.queryByRole("link", { name: "Submit application" })).not.toBeInTheDocument()
    expect(screen.queryByText("from CZK 4,900")).not.toBeInTheDocument()
  })

  it("shows the exact price in the bar of an event with one term", async () => {
    await renderPage({ ...event, terms: [event.terms[1]!] })

    expect(screen.queryByText(/from CZK/)).not.toBeInTheDocument()
    expect(screen.getAllByText(/CZK 5,600/).length).toBeGreaterThan(1)
  })

  it("shows the photo", async () => {
    await renderPage(event)

    expect(document.querySelector("img")).toHaveAttribute(
      "src",
      expect.stringContaining("/public/events/tok123/photo"),
    )
  })

  it("shows no photo for an event without one", async () => {
    await renderPage({ ...event, hasPhoto: false })

    expect(document.querySelector("img")).toBeNull()
  })

  it("leads to the application form", async () => {
    await renderPage(event)

    for (const link of screen.getAllByRole("link", { name: "Submit application" })) {
      expect(link).toHaveAttribute("href", "/apply/tok123")
    }
  })

  it("shows no capacity, occupancy or free beds", async () => {
    await renderPage(event)

    expect(screen.queryByText(/capacity|free bed|occupied|waitlist/i)).not.toBeInTheDocument()
  })

  it("shows a term without a name by its dates only", async () => {
    await renderPage({
      ...event,
      terms: [{ id: "t1", name: null, startsOn: "2027-07-12", endsOn: "2027-07-18", priceCzk: 0 }],
    })

    expect(screen.getAllByText("12–18 Jul 2027").length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Free/).length).toBeGreaterThan(0)
  })

  it("leaves out what the organizer did not fill in", async () => {
    await renderPage({
      ...event,
      description: null,
      location: null,
      contactEmail: null,
      contactPhone: null,
    })

    expect(screen.queryByRole("button", { name: "Show contact" })).not.toBeInTheDocument()
    expect(screen.getByText("Alpine Collective")).toBeInTheDocument()
    expect(screen.queryByRole("heading", { name: "About the event" })).not.toBeInTheDocument()
  })

  describe("many terms (#732)", () => {
    const manyTerms = (count: number): CatalogEventDetail["terms"] =>
      Array.from({ length: count }, (_, index) => {
        const start = new Date(Date.UTC(2027, 0, 2 + index * 7))
        const end = new Date(start.getTime() + 6 * 864e5)
        return {
          id: `t${index + 1}`,
          name: `Week ${index + 1}`,
          startsOn: start.toISOString().slice(0, 10),
          endsOn: end.toISOString().slice(0, 10),
          priceCzk: 4900,
        }
      })

    const termsCard = () => {
      const card = screen
        .getByRole("heading", { name: "Terms and prices" })
        .closest<HTMLElement>("[data-slot=card]")
      if (!card) throw new Error("No terms card")
      return card
    }

    it("keeps the card as drawn up to three terms", async () => {
      await renderPage({ ...event, terms: manyTerms(3) })

      expect(within(termsCard()).getAllByRole("listitem")).toHaveLength(3)
      expect(termsCard()).toHaveClass("md:sticky")
      expect(within(termsCard()).queryByRole("button", { name: /Show/ })).not.toBeInTheDocument()
    })

    it("lets twelve terms scroll with the page, eight first, and unfolds the rest", async () => {
      await renderPage({ ...event, terms: manyTerms(12) })

      expect(termsCard()).not.toHaveClass("md:sticky")
      expect(within(termsCard()).getAllByRole("listitem")).toHaveLength(8)
      const toggle = screen.getByRole("button", { name: "Show 4 more terms" })
      expect(toggle).toHaveAttribute("aria-expanded", "false")
      await userEvent.click(toggle)
      expect(within(termsCard()).getAllByRole("listitem")).toHaveLength(12)
      await userEvent.click(screen.getByRole("button", { name: "Show fewer" }))
      expect(within(termsCard()).getAllByRole("listitem")).toHaveLength(8)
    })

    it("folds a hundred terms to eight and keeps the way to the application form", async () => {
      await renderPage({ ...event, terms: manyTerms(100) })

      expect(within(termsCard()).getAllByRole("listitem")).toHaveLength(8)
      expect(screen.getByRole("button", { name: "Show 92 more terms" })).toBeVisible()
      for (const link of screen.getAllByRole("link", { name: "Submit application" })) {
        expect(link).toHaveAttribute("href", "/apply/tok123")
      }
      expect(screen.getByRole("button", { name: "Show contact" })).toBeVisible()
    })

    it("shows nine terms whole instead of hiding one", async () => {
      await renderPage({ ...event, terms: manyTerms(9) })

      expect(within(termsCard()).getAllByRole("listitem")).toHaveLength(9)
      expect(within(termsCard()).queryByRole("button", { name: /Show/ })).not.toBeInTheDocument()
    })
  })

  // System B: every term row starts with its date tile (Figma 27424:16440, Datovka 27719:4271).
  it("starts every term with its date tile, which repeats the dates only visually", async () => {
    await renderPage(event)

    const tiles = document.querySelectorAll('[data-slot="date-tile"]')
    expect([...tiles].map((tile) => tile.textContent)).toEqual(["Jul12", "Jul19"])
    for (const tile of tiles) expect(tile).toHaveAttribute("aria-hidden", "true")
  })
})
