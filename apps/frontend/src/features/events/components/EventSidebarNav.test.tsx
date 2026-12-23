import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router"
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import type { OrganizerEvent } from "@/features/events/api/events"
import { EventSidebarNav } from "@/features/events/components/EventSidebarNav"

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
  isFree: false,
  termCount: 0,
  startsOn: null,
  endsOn: null,
  applicationsOpen: true,
  scheduledRegistrationAt: null,
  registrationLaunchedAt: null,
  registrationOverdue: false,
  registrationPaused: false,
  registrationPausedAt: null,
  registrationPausedByName: null,
  registrationPauseNote: null,
  allTermsStarted: false,
  evaluationMode: "AUTOMATIC",
  evaluationModePending: false,
  cancellationStartsOn: null,
  cancellationTerms: null,
  paymentPeriodDays: 10,
  isPaymentDateFixed: false,
  automaticPaymentReminder: false,
  evaluationModeLocked: true,
  modules: { payments: true, documentsLogistics: true, economics: true },
  modulesLocked: false,
  hasApplications: false,
  missing: [],
  terms: [],
}

function renderSidebar(path: string, detail: OrganizerEvent = event) {
  vi.spyOn(globalThis, "fetch").mockResolvedValue(
    new Response(JSON.stringify(detail), { headers: { "Content-Type": "application/json" } }),
  )
  const root = createRootRoute({ component: () => <EventSidebarNav eventId="e1" /> })
  const paths = [
    "/organizer/events",
    "/organizer/events/$eventId",
    "/organizer/events/$eventId/applications",
    "/organizer/events/$eventId/applications/$applicationId",
  ]
  const router = createRouter({
    routeTree: root.addChildren(
      paths.map((routePath) => createRoute({ getParentRoute: () => root, path: routePath })),
    ),
    history: createMemoryHistory({ initialEntries: [path] }),
  })
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
}

afterEach(() => vi.restoreAllMocks())

// Navigation A (Figma 27890:4721): inside an event the sidebar holds the way back, the event and its sections.
describe("EventSidebarNav", () => {
  it("leads back to all events without marking them as the current page", async () => {
    renderSidebar("/organizer/events/e1")

    const back = await screen.findByRole("link", { name: "All events" })
    expect(back).toHaveAttribute("href", "/organizer/events")
    expect(back).not.toHaveAttribute("aria-current")
  })

  it("names the event with whether its application is open", async () => {
    renderSidebar("/organizer/events/e1")

    expect(await screen.findByText("Letní kemp Lipno 2027")).toBeInTheDocument()
    expect(screen.getByText("Applications open")).toBeInTheDocument()
  })

  it("keeps only the overview link enabled during setup", async () => {
    renderSidebar("/organizer/events/e1", {
      ...event,
      applicationsOpen: false,
      missing: ["TERM", "EVALUATION_MODE"],
    })

    await screen.findByText(event.name)
    const nav = screen.getByRole("navigation", { name: "Event sections" })
    expect(within(nav).getByRole("link", { name: "Overview" })).toHaveAttribute("href")
    expect(within(nav).getAllByRole("link")).toHaveLength(1)
    for (const button of within(nav).getAllByRole("button")) {
      expect(button).toHaveAttribute("aria-disabled", "true")
      expect(button).not.toBeDisabled()
    }
  })

  it.each([
    { section: "Applications", missing: ["TERM", "EVALUATION_MODE"] },
    { section: "Terms", missing: ["ROOM"] },
  ] satisfies { section: string; missing: OrganizerEvent["missing"] }[])(
    "explains the lock on $section and points to the same overview regardless of setup progress",
    async ({ section, missing }) => {
      const user = userEvent.setup()
      renderSidebar("/organizer/events/e1", { ...event, applicationsOpen: false, missing })

      await screen.findByText(event.name)
      const trigger = screen.getByRole("button", { name: section })
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
      await user.hover(trigger)

      const dialog = await screen.findByRole("dialog", { name: "The event is not ready yet." })
      expect(within(dialog).getByText("Complete the steps in Overview.")).toBeVisible()
      expect(within(dialog).getByRole("link", { name: "Go to Overview" })).toHaveAttribute(
        "href",
        "/organizer/events/e1",
      )
      await user.keyboard("{Escape}")
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument()

      trigger.focus()
      await user.keyboard("{Enter}")
      const overview = screen.getByRole("link", { name: "Go to Overview" })
      expect(overview).toHaveFocus()
      await user.keyboard("{Escape}")
      expect(trigger).toHaveFocus()
      await user.keyboard(" ")
      expect(screen.getByRole("link", { name: "Go to Overview" })).toHaveFocus()
      await user.keyboard("{Enter}")
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    },
  )

  it("keeps the sections available when a completed setup needs a room", async () => {
    renderSidebar("/organizer/events/e1", {
      ...event,
      applicationsOpen: false,
      setupCompleted: true,
      missing: ["ROOM"],
    })

    await screen.findByText(event.name)
    expect(screen.getByRole("link", { name: "Applications" })).toHaveAttribute(
      "href",
      "/organizer/events/e1/applications",
    )
  })

  it("lists the sections in their groups and keeps the section marked on its sub-pages", async () => {
    renderSidebar("/organizer/events/e1/applications/a1")

    const nav = await screen.findByRole("navigation", { name: "Event sections" })
    expect(within(nav).getAllByRole("list")).toHaveLength(4)
    expect(within(nav).getAllByRole("link")).toHaveLength(13)
    expect(within(nav).getByRole("link", { name: "Organizing team" })).toBeInTheDocument()
    const applications = within(nav).getByRole("link", { name: "Applications" })
    await vi.waitFor(() => expect(applications).toHaveAttribute("aria-current", "page"))
    expect(applications).toHaveClass("min-h-10", "text-sm")
    expect(within(nav).getByRole("link", { name: "Overview" })).not.toHaveAttribute("aria-current")
  })

  it("announces only marked sections as new", async () => {
    renderSidebar("/organizer/events/e1", { ...event, newSections: ["meals", "board"] })

    const nav = await screen.findByRole("navigation", { name: "Event sections" })
    expect(
      await within(nav).findByRole("link", { name: "Meals", description: "New" }),
    ).toHaveAttribute("title", "Meals")
    expect(within(nav).getByRole("link", { name: "Board", description: "New" })).toBeVisible()
    expect(within(nav).getByRole("link", { name: "Program" })).not.toHaveAttribute(
      "aria-describedby",
    )
  })

  // D-320: a section of a switched-off module is not a dimmed link, it is not there; a group left
  // without sections goes with its separator.
  it("leaves out the sections of switched-off modules and the groups they empty", async () => {
    renderSidebar("/organizer/events/e1", {
      ...event,
      modules: { payments: false, documentsLogistics: false, economics: false },
    })

    const nav = await screen.findByRole("navigation", { name: "Event sections" })
    await vi.waitFor(() => expect(within(nav).queryByRole("link", { name: "Payments" })).toBeNull())
    expect(within(nav).getAllByRole("list")).toHaveLength(3)
    for (const name of ["Economics", "Meals", "Transport", "Program", "Board"]) {
      expect(within(nav).queryByRole("link", { name })).not.toBeInTheDocument()
    }
    expect(within(nav).getByRole("link", { name: "Applications" })).toBeInTheDocument()
  })
})
