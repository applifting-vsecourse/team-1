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

import { eventKeys } from "@/lib/queryKeys"

import type { OrganizerEvent } from "@/features/events/api/events"
import { EventHeader } from "@/features/events/components/EventHeader"
import { useMarkEventSectionRead } from "@/features/events/hooks/useMarkEventSectionRead"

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

function HeaderWithSectionTracking() {
  useMarkEventSectionRead("e1")
  return <EventHeader eventId="e1" />
}

function renderHeader(
  path: string,
  eventData = event,
  markRead: (request: Request) => Promise<Response> = () =>
    Promise.resolve(new Response(null, { status: 204 })),
) {
  let detail = eventData
  const post = vi.fn(markRead)
  vi.spyOn(globalThis, "fetch").mockImplementation(async (request) => {
    if (!(request instanceof Request) || request.method !== "POST") return Response.json(detail)

    const response = await post(request)
    if (response.ok) {
      const section = new URL(request.url).pathname.split("/").at(-2)
      detail = {
        ...detail,
        newSections: detail.newSections?.filter((key) => key !== section),
        unvisitedSections: detail.unvisitedSections?.filter((key) => key !== section),
      }
    }
    return response
  })
  const queryClient = new QueryClient()
  const root = createRootRoute({ component: HeaderWithSectionTracking })
  const paths = [
    "/organizer/events",
    "/organizer/events/$eventId",
    "/organizer/events/$eventId/capacity",
    "/organizer/events/$eventId/settings",
    "/organizer/events/$eventId/meals",
    "/organizer/events/$eventId/board",
    "/organizer/events/$eventId/payments",
    "/organizer/events/$eventId/payments/overpayments",
  ]
  const routes = paths.map((routePath) =>
    createRoute({ getParentRoute: () => root, path: routePath }),
  )
  const router = createRouter({
    routeTree: root.addChildren(routes),
    history: createMemoryHistory({ initialEntries: [path] }),
  })
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return { router, post, queryClient }
}

afterEach(() => vi.restoreAllMocks())

describe("EventHeader sections", () => {
  it("below lg returns to the event list with a quiet text link, not the round back control", async () => {
    const user = userEvent.setup()
    const { router } = renderHeader("/organizer/events/e1/capacity")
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
      ["Overview", "Applications", "Organizing team", "Payments", "Economics"],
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
    const { post } = renderHeader("/organizer/events/e1", {
      ...event,
      applicationsOpen: false,
      missing: ["TERM", "EVALUATION_MODE"],
      newSections: ["meals"],
    })
    await userEvent.click(
      await screen.findByRole("button", {
        name: "Overview",
        description: "There are new sections",
      }),
    )

    const dialog = await screen.findByRole("dialog", { name: "Event sections" })
    const meals = within(dialog).getByRole("button", { name: "Meals", description: "New" })
    expect(meals).toHaveAttribute("aria-disabled", "true")
    fireEvent.click(meals)
    const explanation = await screen.findByRole("dialog", { name: "The event is not ready yet." })
    expect(within(explanation).getByText("Complete the steps in Overview.")).toBeVisible()
    expect(dialog).toBeVisible()
    expect(post).not.toHaveBeenCalled()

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
  it("shows a pause badge while the application link remains open", async () => {
    renderHeader("/organizer/events/e1", {
      ...event,
      registrationLaunchedAt: "2027-06-01T07:00:00.000Z",
      registrationPaused: true,
    })

    expect(await screen.findByText("Registration paused")).toHaveAttribute(
      "data-variant",
      "warning",
    )
    expect(screen.queryByText("Applications open")).not.toBeInTheDocument()
  })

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

describe("new event sections", () => {
  it("announces new sections in the mobile switcher and clears each after keyboard navigation", async () => {
    const { post } = renderHeader("/organizer/events/e1/settings", {
      ...event,
      newSections: ["meals", "board"],
      unvisitedSections: ["meals", "board"],
    })
    const user = userEvent.setup()
    const trigger = await screen.findByRole("button", {
      name: "Settings",
      description: "There are new sections",
    })
    expect(trigger.querySelector(".bg-brand-warm")).toHaveAttribute("aria-hidden", "true")
    act(() => trigger.focus())
    await user.keyboard("{Enter}")

    const sheet = await screen.findByRole("dialog", { name: "Event sections" })
    const meals = within(sheet).getByRole("link", { name: "Meals", description: "New" })
    expect(post).not.toHaveBeenCalled()
    act(() => meals.focus())
    await user.keyboard("{Enter}")

    expect(
      await screen.findByRole("button", { name: "Meals", description: "There are new sections" }),
    ).toHaveFocus()
    expect(post).toHaveBeenCalledTimes(1)
    expect(new URL(post.mock.calls[0]![0].url).pathname).toMatch(
      /\/events\/e1\/sections\/meals\/read$/,
    )
    await user.keyboard("{Enter}")
    const reopened = await screen.findByRole("dialog", { name: "Event sections" })
    const activeMeals = within(reopened).getByRole("link", { name: "Meals" })
    expect(activeMeals).toHaveAttribute("aria-current", "page")
    expect(activeMeals).not.toHaveAttribute("aria-describedby")
    await user.click(within(reopened).getByRole("link", { name: "Board", description: "New" }))

    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Board" })).not.toHaveAttribute("aria-describedby"),
    )
    expect(post).toHaveBeenCalledTimes(2)
  })

  it("records the first visit from a deep link even if the section has no mark", async () => {
    const { post, queryClient } = renderHeader("/organizer/events/e1/payments/overpayments", {
      ...event,
      unvisitedSections: ["payments"],
      newSections: [],
    })

    expect(await screen.findByRole("button", { name: "Payments" })).toBeVisible()
    await waitFor(() => {
      expect(post).toHaveBeenCalledTimes(1)
      expect(queryClient.getQueryData(eventKeys.detail("e1"))).toMatchObject({
        unvisitedSections: [],
        newSections: [],
      })
    })
  })

  it("shares the pending acknowledgement when revisiting a section before the write finishes", async () => {
    const response = Promise.withResolvers<Response>()
    const { post } = renderHeader(
      "/organizer/events/e1/meals",
      {
        ...event,
        newSections: ["meals"],
        unvisitedSections: ["meals"],
      },
      () => response.promise,
    )
    const user = userEvent.setup()

    await waitFor(() => expect(post).toHaveBeenCalledTimes(1))
    expect(await post.mock.calls[0]![0].text()).toBe("")
    await user.click(await screen.findByRole("button", { name: "Meals" }))
    await user.click(
      within(await screen.findByRole("dialog")).getByRole("link", { name: "Settings" }),
    )
    await user.click(await screen.findByRole("button", { name: "Settings" }))
    await user.click(
      within(await screen.findByRole("dialog")).getByRole("link", {
        name: "Meals",
        description: "New",
      }),
    )
    expect(
      await screen.findByRole("button", { name: "Meals", description: "There are new sections" }),
    ).toBeVisible()

    response.resolve(new Response(null, { status: 204 }))
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Meals" })).not.toHaveAttribute("aria-describedby"),
    )
    expect(post).toHaveBeenCalledTimes(1)
  })

  it("retains a mark after a failed write and retries on a later visit", async () => {
    const markRead = vi
      .fn<(request: Request) => Promise<Response>>()
      .mockResolvedValueOnce(new Response(null, { status: 500 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
    const { post } = renderHeader(
      "/organizer/events/e1/meals",
      {
        ...event,
        newSections: ["meals"],
        unvisitedSections: ["meals"],
      },
      markRead,
    )
    const user = userEvent.setup()

    await waitFor(() => expect(post).toHaveBeenCalledTimes(1))
    await user.click(
      await screen.findByRole("button", { name: "Meals", description: "There are new sections" }),
    )
    await user.click(
      within(await screen.findByRole("dialog")).getByRole("link", { name: "Settings" }),
    )
    await user.click(
      await screen.findByRole("button", {
        name: "Settings",
        description: "There are new sections",
      }),
    )
    await user.click(
      within(await screen.findByRole("dialog")).getByRole("link", {
        name: "Meals",
        description: "New",
      }),
    )

    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Meals" })).not.toHaveAttribute("aria-describedby"),
    )
    expect(post).toHaveBeenCalledTimes(2)
  })
})
