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

import { notify } from "@/lib/notify"

import { EventSetup } from "@/features/events/components/EventSetup"

const base = {
  id: "e1",
  organizationId: "o1",
  organizationName: "Kemp Lipno",
  organizationContactEmail: null,
  name: "Jarní víkend Lipno 2027",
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
  applicationsOpen: false,
  allTermsStarted: false,
  evaluationMode: "AUTOMATIC",
  cancellationStartsOn: null,
  cancellationTerms: null,
  paymentPeriodDays: 10,
  isPaymentDateFixed: false,
  automaticPaymentReminder: false,
  evaluationModeLocked: false,
  modules: { payments: true, documentsLogistics: true, economics: true },
  modulesLocked: false,
  hasApplications: false,
  missing: ["TERM", "EVALUATION_MODE"],
  evaluationModePending: true,
  terms: [],
}

function renderSetup(event: object) {
  vi.spyOn(globalThis, "fetch").mockImplementation(() =>
    Promise.resolve(
      new Response(JSON.stringify(event), { headers: { "Content-Type": "application/json" } }),
    ),
  )
  const root = createRootRoute()
  const page = createRoute({
    getParentRoute: () => root,
    path: "/",
    component: () => <EventSetup eventId="e1" />,
  })
  const events = createRoute({
    getParentRoute: () => root,
    path: "/organizer/events",
    component: () => <p>Events list</p>,
  })
  const router = createRouter({
    routeTree: root.addChildren([page, events]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  })
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
}

afterEach(() => vi.restoreAllMocks())

describe("EventSetup", () => {
  it("shows the setup steps without offering a copy action", async () => {
    renderSetup(base)

    expect(await screen.findByRole("heading", { name: "Application setup" })).toBeInTheDocument()
    expect(screen.getByText("Done: 0 / 4")).toBeInTheDocument()
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Term and price" })).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Capacity" })).toBeInTheDocument()
    expect(screen.queryByRole("heading", { name: "Evaluation mode" })).not.toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Term and price" }).closest("li")).toHaveAttribute(
      "aria-current",
      "step",
    )
    expect(screen.queryByRole("button", { name: /Copy/ })).not.toBeInTheDocument()
  })

  it("marks only the current step, with the grey surface and the orange bar", async () => {
    renderSetup(base)

    const current = (await screen.findByRole("heading", { name: "Term and price" })).closest("li")
    expect(current).toHaveClass("bg-nav-active")
    expect(screen.getByRole("heading", { name: "Term and price" })).toHaveClass("font-semibold")
    expect(current?.querySelector('[data-slot="step-indicator"]')).toHaveClass(
      "bg-nav-indicator",
      "h-6",
      "w-1",
    )
    expect(document.querySelectorAll('[data-slot="step-indicator"]')).toHaveLength(1)
    expect(document.querySelectorAll('[data-slot="task-strip"]')).toHaveLength(1)
    expect(
      screen.getByText("Enter the start and end of the term and the price for taking part."),
    ).toBeVisible()
    expect(screen.getByRole("heading", { name: "Capacity" })).toHaveClass("text-muted-foreground")
    expect(screen.getByRole("heading", { name: "Capacity" }).closest("li")).not.toHaveClass(
      "bg-nav-active",
    )
  })

  // The API names ROOM only for a term without a room.
  it("counts the capacity as not done while the event has no term", async () => {
    renderSetup({ ...base, missing: ["TERM", "EVALUATION_MODE"] })

    expect(await screen.findByText("Done: 0 / 4")).toBeInTheDocument()
    expect(screen.queryByText("Done")).not.toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Term and price" }).closest("li")).toHaveAttribute(
      "aria-current",
      "step",
    )
  })

  it("keeps the active action primary and offers access to event settings", async () => {
    renderSetup(base)

    const addTerm = await screen.findByRole("link", { name: "Add a term and price" })
    expect(addTerm.className).toContain("bg-primary")
    expect(screen.getByRole("link", { name: "Open settings" })).toHaveAttribute(
      "href",
      "/organizer/events/e1/settings#applications",
    )
    expect(screen.queryByRole("link", { name: "Set capacity" })).not.toBeInTheDocument()
  })

  it("stacks an open step's button under its title on a phone", async () => {
    renderSetup(base)

    const settings = await screen.findByRole("link", { name: "Open settings" })
    expect(settings.parentElement).toHaveClass("flex-col", "sm:flex-row")
  })

  it("marks the finished step done and moves on to the capacity", async () => {
    renderSetup({ ...base, termCount: 1, missing: ["ROOM", "EVALUATION_MODE"] })

    expect(await screen.findByText("Done: 1 / 4")).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Term and price" }).closest("li")).toHaveTextContent(
      "Done",
    )
    expect(screen.getAllByText("Done")).toHaveLength(1)
    expect(screen.getByRole("heading", { name: "Capacity" }).closest("li")).toHaveAttribute(
      "aria-current",
      "step",
    )
    expect(screen.getByRole("link", { name: "Edit terms and prices" })).toHaveAttribute(
      "href",
      "/organizer/events/e1/terms",
    )
    expect(screen.getByRole("link", { name: "Set capacity" }).className).toContain("bg-primary")
    expect(screen.getByRole("link", { name: "Open settings" })).toBeVisible()
  })

  it.each([true, false])(
    "keeps the checklist step complete and hides backfilled dates (%s)",
    async (isLaunchBackfilled) => {
      renderSetup({
        ...base,
        termCount: 1,
        evaluationModePending: false,
        registrationLaunchedAt: "2027-01-01T10:00:00Z",
        registrationLaunchBackfilled: isLaunchBackfilled,
        missing: ["ROOM"],
      })

      const step = (await screen.findByRole("heading", { name: "Registration launch" })).closest(
        "li",
      )
      expect(step).toHaveTextContent(
        isLaunchBackfilled ? "Registration launched" : /Launched .+2027/,
      )
    },
  )

  it("says that every term has started and offers no link or setup step (D-271)", async () => {
    renderSetup({
      ...base,
      termCount: 1,
      allTermsStarted: true,
      registrationLaunchedAt: "2027-01-01T10:00:00Z",
      missing: ["ROOM"],
    })

    const title = await screen.findByText("Registration closed")
    const status = title.closest('[role="status"]')
    expect(status).toHaveTextContent("All terms of this event have already started.")
    expect(screen.queryByRole("heading")).not.toBeInTheDocument()
    expect(screen.queryByRole("link")).not.toBeInTheDocument()
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument()
  })

  it("copies the application URL shown in the read-only field", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true })
    const success = vi.spyOn(notify, "success")
    renderSetup({
      ...base,
      termCount: 2,
      applicationsOpen: true,
      allTermsStarted: false,
      evaluationModePending: false,
      missing: [],
    })

    const field = await screen.findByRole("textbox", { name: "The application is available" })
    const link = `${window.location.origin}/apply/tok123`
    expect(field).toHaveValue(link.replace(/^https?:\/\//, ""))
    expect(screen.getByRole("link", { name: "Open page" })).toHaveAttribute("href", link)
    expect(screen.getAllByRole("button", { name: /Copy/ })).toHaveLength(1)
    const copy = screen.getByRole("button", { name: "Copy link" })
    expect(within(copy).getByText("Copy link")).toBeVisible()
    await userEvent.click(copy)

    expect(writeText).toHaveBeenCalledWith(link)
    expect(success).toHaveBeenCalledWith("Link copied to the clipboard")
  })

  // The open overview says nothing about the evaluation mode; it is changed in the settings.
  it("does not show the evaluation mode once applications are open", async () => {
    renderSetup({ ...base, applicationsOpen: true, evaluationModePending: false, missing: [] })

    expect(
      await screen.findByRole("heading", { name: "The application is available" }),
    ).toBeInTheDocument()
    expect(screen.queryByText(/Evaluation mode|Automatic/)).not.toBeInTheDocument()
    expect(screen.queryByRole("link", { name: "Change" })).not.toBeInTheDocument()
    expect(screen.queryByRole("link", { name: "event settings" })).not.toBeInTheDocument()
  })

  it("shows two completed steps and links to settings while the evaluation mode is pending", async () => {
    renderSetup({ ...base, termCount: 1, missing: ["EVALUATION_MODE"] })

    const steps = await screen.findByRole("list", { name: "Application setup steps" })
    expect(steps.querySelectorAll("li")).toHaveLength(4)
    expect(steps.querySelector('[aria-current="step"]')).toHaveTextContent("Event settings")
    expect(screen.getByText("Done: 2 / 4")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Set capacity" })).toHaveAttribute(
      "href",
      "/organizer/events/e1/rooms",
    )
    const settingsLink = screen.getByRole("link", { name: "Open settings" })
    expect(settingsLink).toHaveAttribute("href", "/organizer/events/e1/settings#applications")
    expect(settingsLink.closest("li")).toHaveTextContent(
      "Choose and save the evaluation mode for the event.",
    )
    expect(screen.queryByRole("radio")).not.toBeInTheDocument()
    expect(screen.queryByRole("link", { name: "Open page" })).not.toBeInTheDocument()
  })

  it("marks saved event settings as done while capacity is still missing", async () => {
    renderSetup({
      ...base,
      termCount: 1,
      evaluationMode: "MANUAL",
      evaluationModePending: false,
      missing: ["ROOM"],
    })

    expect(await screen.findByText("Done: 2 / 4")).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Event settings" }).closest("li")).toHaveTextContent(
      "Done",
    )
    expect(screen.getByText(/^Manual/)).toBeVisible()
    expect(screen.getByRole("link", { name: "Change" })).toHaveAttribute(
      "href",
      "/organizer/events/e1/settings#applications",
    )
    expect(screen.getByRole("link", { name: /^Schedule$/ })).toBeVisible()
  })

  it("keeps the completed term and room steps editable while waiting for launch", async () => {
    renderSetup({ ...base, termCount: 1, missing: [], evaluationModePending: false })

    await screen.findByRole("list", { name: "Application setup steps" })
    expect(screen.getByRole("link", { name: "Edit terms and prices" })).toHaveAttribute(
      "href",
      "/organizer/events/e1/terms",
    )
    expect(screen.getByRole("link", { name: "Set capacity" })).toHaveAttribute(
      "href",
      "/organizer/events/e1/rooms",
    )
  })

  it("offers a confirmation at the launch step and keeps the link hidden until launch completes", async () => {
    renderSetup({ ...base, termCount: 1, missing: [], evaluationModePending: false })

    expect(await screen.findByText("Done: 3 / 4")).toBeVisible()
    expect(screen.getByRole("link", { name: "Schedule launch" })).toHaveAttribute(
      "href",
      "/organizer/events/e1/settings#registration-schedule",
    )
    await userEvent.click(screen.getByRole("button", { name: "Launch now" }))
    expect(screen.getByRole("dialog", { name: "Launch registration?" })).toBeVisible()
    await userEvent.click(screen.getByRole("button", { name: "Back" }))
    expect(screen.queryByRole("link", { name: "Open page" })).not.toBeInTheDocument()
  })

  it.each([
    { scheduledRegistrationAt: "2027-06-01T07:00:00Z", registrationScheduleChanged: false },
    { scheduledRegistrationAt: "2027-06-08T07:00:00Z", registrationScheduleChanged: true },
    { scheduledRegistrationAt: null, registrationScheduleChanged: true },
  ])("shares the same eligible link before launch ($scheduledRegistrationAt)", async (schedule) => {
    renderSetup({ ...base, termCount: 1, missing: [], evaluationModePending: false, ...schedule })

    expect(await screen.findByRole("link", { name: "Open page" })).toHaveAttribute(
      "href",
      `${window.location.origin}/apply/tok123`,
    )
    expect(screen.getByRole("textbox", { name: "Application link" })).toBeVisible()
    expect(screen.queryByText("The application is available")).not.toBeInTheDocument()
    if (schedule.scheduledRegistrationAt) {
      expect(screen.getByText(/You can share the link now/)).toBeVisible()
      expect(screen.getByRole("link", { name: "Change time" })).toBeVisible()
    }
  })

  it("clearly explains a missed schedule while all terms have already started", async () => {
    renderSetup({
      ...base,
      termCount: 1,
      missing: [],
      allTermsStarted: true,
      evaluationModePending: false,
      scheduledRegistrationAt: "2027-01-01T10:00:00.000Z",
      registrationOverdue: true,
    })

    const warning = await screen.findByText(
      "Registration will launch as soon as you add a term that hasn’t started yet.",
    )
    expect(warning.closest('[role="status"]')).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Add term" })).toBeVisible()
    expect(screen.queryByRole("button", { name: "Launch now" })).not.toBeInTheDocument()
    expect(screen.queryByRole("link", { name: "Open page" })).not.toBeInTheDocument()
  })
})
