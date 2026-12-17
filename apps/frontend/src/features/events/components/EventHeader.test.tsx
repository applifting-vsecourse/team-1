import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router"
import { fireEvent, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import type { OrganizerEvent } from "@/features/events/api/events"
import { EventHeader } from "@/features/events/components/EventHeader"

const event: OrganizerEvent = {
  id: "e1",
  organizationId: "o1",
  organizationName: "Kemp Lipno",
  organizationContactEmail: null,
  name: "Letní kemp Lipno 2027",
  description: null,
  location: null,
  contactEmail: null,
  contactPhone: null,
  publishedInCatalog: false,
  photoFileName: null,
  publicToken: "tok123",
  createdAt: "2027-01-01T10:00:00.000Z",
  termCount: 0,
  startsOn: null,
  endsOn: null,
  applicationsOpen: true,
  scheduledRegistrationAt: null,
  registrationLaunchedAt: null,
  registrationOverdue: false,
  allTermsStarted: false,
  evaluationMode: "AUTOMATIC",
  evaluationModePending: false,
  cancellationStartsOn: null,
  cancellationTerms: null,
  automaticPaymentReminder: false,
  evaluationModeLocked: true,
  modules: { payments: true, documentsLogistics: true, economics: true },
  modulesLocked: false,
  hasApplications: false,
  missing: [],
  terms: [],
}

function renderHeader(path: string, eventData = event) {
  vi.spyOn(globalThis, "fetch").mockResolvedValue(
    new Response(JSON.stringify(eventData), { headers: { "Content-Type": "application/json" } }),
  )
  const root = createRootRoute({ component: () => <EventHeader eventId="e1" /> })
  const paths = [
    "/organizer/events",
    "/organizer/events/$eventId",
    "/organizer/events/$eventId/capacity",
    "/organizer/events/$eventId/settings",
  ]
  const routes = paths.map((routePath) =>
    createRoute({ getParentRoute: () => root, path: routePath }),
  )
  const router = createRouter({
    routeTree: root.addChildren(routes),
    history: createMemoryHistory({ initialEntries: [path] }),
  })
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return router
}

afterEach(() => vi.restoreAllMocks())

describe("EventHeader sections", () => {
  it("below lg returns to the event list with a quiet text link, not the round back control", async () => {
    const user = userEvent.setup()
    const router = renderHeader("/organizer/events/e1/capacity")
    const back = await screen.findByRole("link", { name: "All events" })

    // From lg the sidebar's „All events“ is the way back, so the header's link is phone-only.
    expect(back).toHaveClass("lg:hidden", "min-h-control", "text-muted-foreground")
    expect(back).not.toHaveClass("rounded-full")
    // One way back per screen: a sub-page's own back link (data-slot="back-link") hides this one.
    expect(back).toHaveAttribute("data-slot", "event-back-link")
    expect(back).toHaveClass("group-has-[[data-slot=back-link]]/event:hidden")
    await user.tab()
    expect(back).toHaveFocus()
    await user.keyboard("{Enter}")
    await vi.waitFor(() => expect(router.state.location.pathname).toBe("/organizer/events"))
  })

  it("shows only the current section below lg", async () => {
    renderHeader("/organizer/events/e1/capacity")

    const trigger = await screen.findByRole("button", { name: /Capacity/ })
    expect(trigger).toHaveTextContent(/^Capacity$/)
  })

  it("opens a modal sheet with every section in its group and marks the current one", async () => {
    renderHeader("/organizer/events/e1")
    await userEvent.click(await screen.findByRole("button", { name: /Overview/ }))

    const dialog = await screen.findByRole("dialog", { name: "Event sections" })
    expect(dialog).toHaveAttribute("data-slot", "sheet-content")
    expect(within(dialog).getByRole("button", { name: "Close event sections" })).toBeVisible()
    const groups = within(dialog).getAllByRole("list")
    expect(
      groups.map((group) =>
        within(group)
          .getAllByRole("link")
          .map((link) => link.textContent),
      ),
    ).toEqual([
      ["Overview", "Applications", "Payments", "Economics"],
      ["Capacity", "Meals", "Accommodation", "Terms", "Transport"],
      ["Program", "Board"],
      ["Settings"],
    ])
    const overview = within(dialog).getByRole("link", { name: "Overview" })
    expect(overview).toHaveAttribute("aria-current", "page")
    expect(overview).toHaveClass("data-[status=active]:bg-nav-active", "min-h-control")
    expect(within(dialog).getByRole("link", { name: "Economics" })).toHaveAttribute(
      "href",
      "/organizer/events/e1/economics",
    )
    const capacity = within(dialog).getByRole("link", { name: "Capacity" })
    expect(capacity).toHaveAttribute("href", "/organizer/events/e1/capacity")

    await userEvent.click(capacity)
    expect(await screen.findByRole("button", { name: "Capacity" })).toBeVisible()
    await vi.waitFor(() =>
      expect(screen.queryByRole("dialog", { name: "Event sections" })).not.toBeInTheDocument(),
    )
  })

  it("keeps the mobile sheet open when the organizer taps a locked section", async () => {
    renderHeader("/organizer/events/e1", {
      ...event,
      applicationsOpen: false,
      missing: ["TERM", "EVALUATION_MODE"],
    })
    await userEvent.click(await screen.findByRole("button", { name: "Overview" }))

    const dialog = await screen.findByRole("dialog", { name: "Event sections" })
    const applications = within(dialog).getByRole("button", { name: "Applications" })
    expect(applications).toHaveAttribute("aria-disabled", "true")
    fireEvent.click(applications)
    const explanation = await screen.findByRole("dialog", { name: "The event is not ready yet." })
    expect(within(explanation).getByText("Complete the steps in Overview.")).toBeVisible()
    expect(dialog).toBeVisible()

    await userEvent.click(within(explanation).getByRole("link", { name: "Go to Overview" }))
    await vi.waitFor(() => expect(dialog).not.toBeInTheDocument())
  })

  // The row of tabs is gone (D-038): from lg the sections are in the contextual sidebar.
  it("has no row of section tabs above the content", async () => {
    renderHeader("/organizer/events/e1/capacity")
    await screen.findByRole("button", { name: /Capacity/ })

    expect(screen.queryByRole("link", { name: "Capacity" })).not.toBeInTheDocument()
    expect(screen.getByRole("navigation", { name: "Event sections" })).toHaveClass("lg:hidden")
  })
})

// Figma F5: every section has the same header — no band or illustration, the BrandDivider under it.
describe("EventHeader head", () => {
  it("uses the same term count format as the event list", async () => {
    renderHeader("/organizer/events/e1", {
      ...event,
      termCount: 2,
      startsOn: "2027-07-12",
      endsOn: "2027-07-25",
    })

    expect(await screen.findByText("Kemp Lipno · Terms: 2 · July 2027")).toBeVisible()
  })

  it.each(["/organizer/events/e1", "/organizer/events/e1/settings"])(
    "is the same on %s: name, status, „organization · dates“ and the divider",
    async (path) => {
      renderHeader(path)

      const title = await screen.findByRole("heading", { level: 1, name: "Letní kemp Lipno 2027" })
      const header = title.closest("header")!
      expect(within(header).getByText("Applications open")).toBeInTheDocument()
      expect(within(header).getByText("Kemp Lipno · No term yet")).toBeInTheDocument()
      expect(header.querySelector("svg[focusable=false]")).toBeNull()
      expect(header.lastElementChild).toHaveAttribute("aria-hidden", "true")
      expect(header.lastElementChild?.querySelector(".bg-brand-warm")).not.toBeNull()
    },
  )
})
