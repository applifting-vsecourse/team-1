import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router"
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { notify } from "@/lib/notify"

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
  vi.spyOn(globalThis, "fetch").mockImplementation(() => Promise.resolve(Response.json(detail)))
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
  return render(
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

  it.each(["BILLED", "PAID"] as const)(
    "hides disabled sections after %s",
    async (billingStatus) => {
      renderSidebar("/organizer/events/e1", {
        ...event,
        billingStatus,
        modules: { ...event.modules, economics: false },
      })
      await screen.findByText(event.name)
      expect(screen.queryByRole("button", { name: "Economics" })).toBeNull()
      expect(screen.queryByRole("link", { name: "Economics" })).toBeNull()
      expect(screen.getByRole("link", { name: "Payments" })).toBeVisible()
    },
  )

  it("offers a disabled module from the menu only, with the current lock rule", async () => {
    renderSidebar("/organizer/events/e1", {
      ...event,
      modules: { payments: false, documentsLogistics: false, economics: false },
    })
    const nav = await screen.findByRole("navigation", { name: "Event sections" })
    const trigger = await within(nav).findByRole("button", { name: "Transport" })
    expect(trigger).toHaveAccessibleDescription("Module off")
    expect(within(nav).queryByRole("link", { name: "Transport" })).toBeNull()
    expect(screen.queryByRole("dialog")).toBeNull()
    await userEvent.click(trigger)
    const panel = await screen.findByRole("dialog")
    expect(within(panel).getByText(/CZK 15/)).toBeVisible()
    expect(within(panel).getByText(/only while/)).toBeVisible()
    expect(within(panel).getByRole("button", { name: "Enable module" })).toBeEnabled()
  })

  it.each(["saved", "unmounted"] as const)(
    "enables a module through the menu: %s",
    async (state) => {
      const user = userEvent.setup()
      const detail = { ...event, modules: { ...event.modules, economics: false } }
      const view = renderSidebar("/organizer/events/e1", detail)
      await user.click(await screen.findByRole("button", { name: "Economics" }))
      const current = {
        participants: 0,
        pricePerParticipantCzk: 45,
        feeCzk: 0,
        isFree: false,
        modules: [],
      }
      const fresh = Promise.withResolvers<Response>()
      const save = Promise.withResolvers<Response>()
      vi.mocked(globalThis.fetch)
        .mockReturnValueOnce(fresh.promise)
        .mockResolvedValueOnce(
          Response.json({ current, proposed: { ...current, pricePerParticipantCzk: 65 } }),
        )
        .mockReturnValueOnce(save.promise)
      await user.click(screen.getByRole("button", { name: "Enable module" }))
      const dialog = await screen.findByRole("dialog", { name: "Enable the Economics module?" })
      const confirm = within(dialog).getByRole("button", { name: "Enable module" })
      expect(confirm).toBeDisabled()
      expect(within(dialog).queryByText(/You can still switch modules off/)).toBeNull()
      fresh.resolve(Response.json({ ...detail, modulesLocked: true, hasApplications: true }))
      expect(await within(dialog).findByText(/The event already has an application/)).toBeVisible()
      await user.click(confirm)
      await waitFor(() => expect(confirm).toBeDisabled())
      if (state === "unmounted") {
        const notifyError = vi.spyOn(notify, "error").mockImplementation(() => undefined)
        view.unmount()
        save.resolve(Response.json({}, { status: 409 }))
        await waitFor(() => expect(notifyError).toHaveBeenCalledWith("Could not save the modules"))
        return
      }
      vi.mocked(globalThis.fetch).mockImplementation(() => Promise.resolve(Response.json(event)))
      save.resolve(Response.json(event))
      const link = await screen.findByRole("link", { name: "Economics" })
      await waitFor(() => expect(link).toHaveFocus())
      expect(dialog).not.toBeInTheDocument()
    },
  )

  it("keeps a hovered offer and its fee confirmation open when the pointer leaves", async () => {
    const user = userEvent.setup()
    renderSidebar("/organizer/events/e1", {
      ...event,
      modules: { ...event.modules, economics: false },
      hasApplications: true,
      modulesLocked: true,
    })
    await user.hover(await screen.findByRole("button", { name: "Economics" }))
    const offer = await screen.findByRole("dialog", { name: "Economics" })
    const enable = within(offer).getByRole("button", { name: "Enable module" })
    const current = {
      participants: 2,
      pricePerParticipantCzk: 45,
      feeCzk: 90,
      isFree: false,
      modules: [],
    }
    const proposed = { ...current, pricePerParticipantCzk: 65, feeCzk: 130 }
    const save = Promise.withResolvers<Response>()
    vi.mocked(globalThis.fetch)
      .mockResolvedValueOnce(
        Response.json({
          ...event,
          modulesLocked: true,
          modules: { ...event.modules, economics: false },
        }),
      )
      .mockResolvedValueOnce(Response.json({ current, proposed }))
      .mockReturnValueOnce(save.promise)
    await user.click(enable)
    const dialog = await screen.findByRole("dialog", { name: "Enable the Economics module?" })
    expect(await within(dialog).findByText(/45 → CZK 65/)).toBeVisible()

    vi.useFakeTimers()
    try {
      fireEvent.pointerLeave(offer)
      act(() => {
        vi.advanceTimersByTime(200)
      })
      expect(dialog).toBeVisible()
    } finally {
      vi.useRealTimers()
    }

    const confirm = within(dialog).getByRole("button", { name: "Enable module" })
    await user.click(confirm)
    await waitFor(() => expect(confirm).toBeDisabled())
    await user.keyboard("{Escape}")
    await user.click(document.querySelector("[data-slot=dialog-overlay]")!)
    save.resolve(Response.json({}, { status: 409 }))
    expect(await within(dialog).findByText("Could not save the modules")).toBeVisible()
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }))
    await waitFor(() => expect(enable).toHaveFocus())
    await user.keyboard("{Escape}")
    expect(offer).not.toBeInTheDocument()
  })

  it("previews the price from the menu without applications and cancels without saving", async () => {
    const user = userEvent.setup()
    renderSidebar("/organizer/events/e1", {
      ...event,
      modules: { ...event.modules, economics: false },
    })
    await user.hover(await screen.findByRole("button", { name: "Economics" }))
    const offer = await screen.findByRole("dialog", { name: "Economics" })
    const enable = within(offer).getByRole("button", { name: "Enable module" })
    const current = {
      participants: 0,
      pricePerParticipantCzk: 45,
      feeCzk: 0,
      isFree: false,
      modules: [],
    }
    vi.mocked(globalThis.fetch)
      .mockClear()
      .mockResolvedValueOnce(
        Response.json({ ...event, modules: { ...event.modules, economics: false } }),
      )
      .mockResolvedValueOnce(
        Response.json({ current, proposed: { ...current, pricePerParticipantCzk: 65 } }),
      )
    await user.click(enable)
    const dialog = await screen.findByRole("dialog", { name: "Enable the Economics module?" })
    expect(await within(dialog).findByText(/45 → CZK 65/)).toBeVisible()
    expect(within(dialog).getByText(/Once the event receives its first application/)).toBeVisible()
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }))
    await waitFor(() => expect(enable).toHaveFocus())
    expect(globalThis.fetch).toHaveBeenCalledTimes(2)
    expect(dialog).not.toBeInTheDocument()
  })
})
