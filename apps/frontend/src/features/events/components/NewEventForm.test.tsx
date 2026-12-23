import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { notify } from "@/lib/notify"

import type { OrganizerEvent } from "@/features/events/api/events"
import { NewEventPage } from "@/features/events/components/NewEventForm"

const json = (body: unknown) =>
  new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json" } })

/** An event as the list returns it; only its organization matters to the dialog. */
const earlierEvent = {
  id: "e1",
  organizationId: "o1",
  organizationName: "Kemp Lipno",
  organizationContactEmail: null,
  name: "Loni",
  description: null,
  location: null,
  contactEmail: null,
  contactPhone: null,
  publishedInCatalog: false,
  photoFileName: null,
  publicToken: "tok",
  createdAt: "2027-01-01T10:00:00.000Z",
  isFree: true,
  scheduledRegistrationAt: null,
  registrationLaunchedAt: null,
  registrationOverdue: false,
  registrationPaused: false,
  registrationPausedAt: null,
  registrationPausedByName: null,
  registrationPauseNote: null,
  termCount: 0,
  startsOn: null,
  endsOn: null,
  applicationsOpen: false,
  allTermsStarted: false,
  evaluationMode: "AUTOMATIC",
  evaluationModePending: false,
  cancellationStartsOn: null,
  cancellationTerms: null,
  automaticPaymentReminder: false,
  evaluationModeLocked: false,
  hasApplications: false,
  missing: [],
  terms: [],
  modules: { payments: true, documentsLogistics: true, economics: true },
  modulesLocked: true,
  paymentPeriodDays: 10,
  isPaymentDateFixed: false,
} satisfies OrganizerEvent

function renderPage(
  events: OrganizerEvent[] = [earlierEvent],
  created?: OrganizerEvent,
  isFirstEventEligible = true,
) {
  const bodies: unknown[] = []
  const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const request = input as Request
    if (request.method === "POST") {
      bodies.push(await request.clone().json())
      if (created) return json(created)
    }
    if (request.url.endsWith("/organizer/events") && request.method === "GET") return json(events)
    return json({
      organizations: [{ id: "o1", name: "Kemp Lipno", firstEventEligible: isFirstEventEligible }],
    })
  })
  const root = createRootRoute()
  const page = createRoute({ getParentRoute: () => root, path: "/", component: NewEventPage })
  const list = createRoute({ getParentRoute: () => root, path: "/organizer/events" })
  const router = createRouter({
    routeTree: root.addChildren([page, list]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  })
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return { fetchMock, bodies }
}

afterEach(() => vi.restoreAllMocks())

describe("NewEventPage", () => {
  it("asks for the name and sends nothing until it is filled in", async () => {
    const { fetchMock } = renderPage()

    await userEvent.click(await screen.findByRole("button", { name: "Create event" }))

    expect(await screen.findByText("Enter the event name.")).toBeInTheDocument()
    expect(screen.getByLabelText("Event name *")).toHaveAttribute("aria-invalid", "true")
    const posts = fetchMock.mock.calls.filter(([request]) => (request as Request).method === "POST")
    expect(posts).toHaveLength(0)
  })

  // Figma F5 (15398:322): no intro text under the title, only the required-fields note.
  it("has no intro text, only the note on the required fields", async () => {
    renderPage()

    const dialog = await screen.findByRole("dialog", { name: "Create event" })
    expect(dialog).not.toHaveAttribute("aria-describedby")
    expect(await screen.findByText("* Required fields.")).toBeInTheDocument()
    expect(screen.queryByText(/Create the event first/)).not.toBeInTheDocument()
  })

  // D-320: a new event starts with the base only; the other modules are the organizer's choice.
  it("lists the modules with the base on and the rest off", async () => {
    renderPage()

    expect(await screen.findByRole("checkbox", { name: "Base" })).toBeChecked()
    expect(screen.getByRole("checkbox", { name: "Base" })).toBeDisabled()
    for (const name of ["Payments", "Documents and logistics", "Economics"]) {
      expect(screen.getByRole("checkbox", { name })).not.toBeChecked()
    }
    expect(screen.getByText(/Prices exclude VAT/)).toBeInTheDocument()
  })

  it("sends the modules the organizer ticked", async () => {
    const { bodies } = renderPage()

    await userEvent.type(await screen.findByLabelText("Event name *"), "Kemp")
    await userEvent.click(screen.getByRole("checkbox", { name: "Economics" }))
    await userEvent.click(screen.getByRole("button", { name: "Create event" }))

    await waitFor(() => expect(bodies).toHaveLength(1))
    expect(bodies[0]).toMatchObject({
      name: "Kemp",
      modules: { payments: false, documentsLogistics: false, economics: true },
    })
  })

  it("keeps optional modules editable when an older organization has no events", async () => {
    const { bodies } = renderPage([], undefined, false)
    const economics = await screen.findByRole("checkbox", { name: "Economics" })
    expect(economics).not.toBeChecked()
    expect(screen.queryByText("Free")).not.toBeInTheDocument()
    await userEvent.click(economics)
    await userEvent.type(screen.getByLabelText("Event name *"), "Kemp")
    await userEvent.click(screen.getByRole("button", { name: "Create event" }))
    await waitFor(() => expect(bodies).toHaveLength(1))
    expect(bodies[0]).toMatchObject({ modules: { economics: true } })
  })

  // D-322: the first event of an organization is free and has every module.
  it("offers the first event of an organization free, with every module on", async () => {
    const { bodies } = renderPage([])

    expect(await screen.findByText(/The first event of a new organization is free/)).toBeVisible()
    for (const checkbox of screen.getAllByRole("checkbox")) {
      expect(checkbox).toBeChecked()
    }
    expect(screen.getByText(/The fee for this event is/)).toHaveTextContent("CZK 0")
    await userEvent.type(screen.getByLabelText("Event name *"), "Kemp")
    await userEvent.click(screen.getByRole("button", { name: "Create event" }))

    await waitFor(() => expect(bodies).toHaveLength(1))
    // The server decides the modules of a free event, so a stale dialog can't order paid ones.
    expect(bodies[0]).not.toHaveProperty("modules")
  })

  it("warns when the event offered as free was created as a paid one", async () => {
    const warning = vi.spyOn(notify, "warning")
    renderPage([], { ...earlierEvent, isFree: false })

    await userEvent.type(await screen.findByLabelText("Event name *"), "Kemp")
    await userEvent.click(screen.getByRole("button", { name: "Create event" }))

    await waitFor(() => expect(warning).toHaveBeenCalledWith(expect.stringMatching(/paid one/)))
  })
})
