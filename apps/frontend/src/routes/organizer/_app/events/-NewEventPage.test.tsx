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

import { NewEventPage } from "./-NewEventPage"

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
  created?: OrganizerEvent | "fails",
  isFirstEventEligible = true,
  organizations = [{ id: "o1", name: "Kemp Lipno", firstEventEligible: isFirstEventEligible }],
) {
  const bodies: unknown[] = []
  const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const request = input as Request
    if (request.method === "POST") {
      bodies.push(await request.clone().json())
      if (created === "fails") {
        return new Response(JSON.stringify({ statusCode: 500, code: "INTERNAL", message: "" }), {
          status: 500,
          headers: { "Content-Type": "application/json" },
        })
      }
      if (created) return json(created)
    }
    if (request.url.endsWith("/organizer/events") && request.method === "GET") return json(events)
    return json({ organizations })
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

let spot = 0
/**
 * Presses a step button at a place of its own: without layout every click is at 0,0, and the dialog
 * takes two quick ones at the same place for a double click.
 */
async function pressStep(name: "Next" | "Back") {
  spot += 100
  await userEvent.pointer({
    keys: "[MouseLeft]",
    target: screen.getByRole("button", { name }),
    coords: { clientX: spot, clientY: spot },
  })
}

/** The name is enough to go on: the form preselects the first organization from `renderPage`. */
async function goToModules(name = "Kemp") {
  await userEvent.type(await screen.findByLabelText("Event name *"), name)
  await pressStep("Next")
  await screen.findByText("Step 2 of 2 · Modules")
}

const postsOf = (fetchMock: ReturnType<typeof renderPage>["fetchMock"]) =>
  fetchMock.mock.calls.filter(([request]) => (request as Request).method === "POST")

afterEach(() => vi.restoreAllMocks())

describe("NewEventPage", () => {
  it("asks for the name and stays in the first step until it is filled in", async () => {
    const { fetchMock } = renderPage()

    expect(await screen.findByText("Step 1 of 2 · Basic details")).toBeInTheDocument()
    await pressStep("Next")

    expect(await screen.findByText("Enter the event name.")).toBeInTheDocument()
    expect(screen.getByLabelText("Event name *")).toHaveAttribute("aria-invalid", "true")
    expect(screen.getByText("Step 1 of 2 · Basic details")).toBeInTheDocument()
    expect(postsOf(fetchMock)).toHaveLength(0)
  })

  it("creates the event only after the second step is confirmed", async () => {
    const { fetchMock, bodies } = renderPage()

    await goToModules()
    expect(screen.queryByLabelText("Event name *")).not.toBeInTheDocument()
    expect(screen.queryByText("* Required fields.")).not.toBeInTheDocument()
    expect(postsOf(fetchMock)).toHaveLength(0)

    await userEvent.click(screen.getByRole("button", { name: "Create event" }))
    await waitFor(() => expect(bodies).toHaveLength(1))
  })

  it("does not create the event on a double click on Next", async () => {
    const { fetchMock } = renderPage()

    await userEvent.type(await screen.findByLabelText("Event name *"), "Kemp")
    await userEvent.dblClick(screen.getByRole("button", { name: "Next" }))

    expect(await screen.findByText("Step 2 of 2 · Modules")).toBeInTheDocument()
    expect(postsOf(fetchMock)).toHaveLength(0)
  })

  it.each(["label", "checkbox"])(
    "does not switch a module on when the second tap on Next lands on its %s",
    async (target) => {
      const { bodies } = renderPage()
      const user = userEvent.setup()
      const tap = (element: Element) =>
        user.pointer({
          keys: "[TouchA]",
          target: element,
          coords: { clientX: 180, clientY: 591 },
        })

      await user.type(await screen.findByLabelText("Event name *"), "Kemp")
      await tap(screen.getByRole("button", { name: "Next" }))
      const economics = await screen.findByRole("checkbox", { name: "Economics" })
      await tap(target === "label" ? screen.getByText("Economics") : economics)
      expect(economics).not.toBeChecked()

      await user.click(screen.getByRole("button", { name: "Create event" }))
      await waitFor(() => expect(bodies).toHaveLength(1))
      expect(bodies[0]).toMatchObject({
        modules: { payments: false, documentsLogistics: false, economics: false },
      })
    },
  )

  it("keeps what both steps hold when going back", async () => {
    const { bodies } = renderPage()

    await userEvent.type(await screen.findByLabelText("Venue"), "Lipno")
    await userEvent.type(screen.getByLabelText("Event description"), "A week by the lake")
    await goToModules()
    await userEvent.click(screen.getByRole("checkbox", { name: "Economics" }))
    await pressStep("Back")

    expect(screen.getByLabelText("Event name *")).toHaveValue("Kemp")
    expect(screen.getByLabelText("Venue")).toHaveValue("Lipno")
    expect(screen.getByLabelText("Event description")).toHaveValue("A week by the lake")
    await pressStep("Next")
    expect(await screen.findByRole("checkbox", { name: "Economics" })).toBeChecked()

    await userEvent.click(screen.getByRole("button", { name: "Create event" }))
    await waitFor(() => expect(bodies).toHaveLength(1))
    expect(bodies[0]).toEqual({
      organizationId: "o1",
      name: "Kemp",
      location: "Lipno",
      description: "A week by the lake",
      modules: { payments: false, documentsLogistics: false, economics: true },
    })
  })

  it("follows the organization chosen in the first step", async () => {
    renderPage([earlierEvent], undefined, true, [
      { id: "o1", name: "Kemp Lipno", firstEventEligible: false },
      { id: "o2", name: "Oddíl Javor", firstEventEligible: true },
    ])
    const choose = async (name: string) => {
      await userEvent.click(screen.getByRole("combobox", { name: "Organization *" }))
      await userEvent.click(await screen.findByRole("option", { name }))
      await pressStep("Next")
      await screen.findByText("Step 2 of 2 · Modules")
    }

    await goToModules()
    expect(screen.queryByText("Free")).not.toBeInTheDocument()
    expect(screen.getByRole("checkbox", { name: "Payments" })).not.toBeChecked()

    await pressStep("Back")
    await choose("Oddíl Javor")
    expect(screen.getByText("Free")).toBeInTheDocument()
    expect(screen.getByRole("checkbox", { name: "Payments" })).toBeChecked()

    await pressStep("Back")
    await choose("Kemp Lipno")
    expect(screen.queryByText("Free")).not.toBeInTheDocument()
    expect(screen.getByRole("checkbox", { name: "Payments" })).not.toBeChecked()
  })

  it("shows a failed creation in the second step and drops it when going back", async () => {
    renderPage([earlierEvent], "fails")

    await goToModules()
    await userEvent.click(screen.getByRole("button", { name: "Create event" }))
    expect(await screen.findByRole("alert")).toBeInTheDocument()

    await pressStep("Back")
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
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
    await goToModules()

    expect(screen.getByRole("checkbox", { name: "Base" })).toBeChecked()
    expect(screen.getByRole("checkbox", { name: "Base" })).toBeDisabled()
    for (const name of ["Payments", "Documents and logistics", "Economics"]) {
      expect(screen.getByRole("checkbox", { name })).not.toBeChecked()
    }
    expect(screen.getByText(/Prices exclude VAT/)).toBeInTheDocument()
  })

  it("sends the modules the organizer ticked", async () => {
    const { bodies } = renderPage()

    await goToModules()
    await userEvent.click(screen.getByRole("checkbox", { name: "Economics" }))
    await userEvent.click(screen.getByRole("button", { name: "Create event" }))

    await waitFor(() => expect(bodies).toHaveLength(1))
    expect(bodies[0]).toMatchObject({
      name: "Kemp",
      modules: { payments: false, documentsLogistics: false, economics: true },
    })
  })

  // D-321: every paid module at once, for the sum of the prices and no discount.
  it("switches every module on with one option that is off at first", async () => {
    const { bodies } = renderPage()
    await goToModules()

    const all = screen.getByRole("checkbox", { name: "Enable all modules" })
    expect(all).not.toBeChecked()
    expect(screen.getAllByText("CZK 80 per participant, excluding VAT")).not.toHaveLength(0)

    await userEvent.click(all)
    expect(all).toBeChecked()
    for (const name of ["Payments", "Documents and logistics", "Economics"]) {
      expect(screen.getByRole("checkbox", { name })).toBeChecked()
    }

    await userEvent.click(screen.getByRole("button", { name: "Create event" }))
    await waitFor(() => expect(bodies).toHaveLength(1))
    expect(bodies[0]).toMatchObject({
      modules: { payments: true, documentsLogistics: true, economics: true },
    })
  })

  it("lets a module be switched off again and shows that only some are on", async () => {
    renderPage()
    await goToModules()
    const all = screen.getByRole("checkbox", { name: "Enable all modules" })
    const economics = screen.getByRole("checkbox", { name: "Economics" })

    await userEvent.click(all)
    await userEvent.click(economics)
    expect(economics).not.toBeChecked()
    expect(screen.getByRole("checkbox", { name: "Payments" })).toBeChecked()
    expect(all).toBePartiallyChecked()

    // From the mixed state the option turns the rest on, from the full one everything off.
    await userEvent.click(all)
    expect(all).toBeChecked()
    expect(economics).toBeChecked()
    await userEvent.click(all)
    expect(all).not.toBeChecked()
    expect(economics).not.toBeChecked()
    expect(screen.getByRole("checkbox", { name: "Base" })).toBeChecked()
  })

  it("keeps optional modules editable when an older organization has no events", async () => {
    const { bodies } = renderPage([], undefined, false)
    await goToModules()
    const economics = screen.getByRole("checkbox", { name: "Economics" })
    expect(economics).not.toBeChecked()
    expect(screen.queryByText("Free")).not.toBeInTheDocument()
    await userEvent.click(economics)
    await userEvent.click(screen.getByRole("button", { name: "Create event" }))
    await waitFor(() => expect(bodies).toHaveLength(1))
    expect(bodies[0]).toMatchObject({ modules: { economics: true } })
  })

  // D-322: the first event of an organization is free and has every module.
  it("offers the first event of an organization free, with every module on", async () => {
    const { bodies } = renderPage([])
    await goToModules()

    expect(await screen.findByText(/The first event of a new organization is free/)).toBeVisible()
    for (const checkbox of screen.getAllByRole("checkbox")) {
      expect(checkbox).toBeChecked()
    }
    expect(screen.queryByText("Enable all modules")).not.toBeInTheDocument()
    expect(screen.getByText(/The fee for this event is/)).toHaveTextContent("CZK 0")
    await userEvent.click(screen.getByRole("button", { name: "Create event" }))

    await waitFor(() => expect(bodies).toHaveLength(1))
    // The server decides the modules of a free event, so a stale dialog can't order paid ones.
    expect(bodies[0]).not.toHaveProperty("modules")
  })

  it("warns when the event offered as free was created as a paid one", async () => {
    const warning = vi.spyOn(notify, "warning")
    renderPage([], { ...earlierEvent, isFree: false })

    await goToModules()
    await userEvent.click(screen.getByRole("button", { name: "Create event" }))

    await waitFor(() => expect(warning).toHaveBeenCalledWith(expect.stringMatching(/paid one/)))
  })
})
