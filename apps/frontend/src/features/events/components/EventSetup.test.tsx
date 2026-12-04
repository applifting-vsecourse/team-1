import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router"
import { render, screen } from "@testing-library/react"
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
  termCount: 0,
  startsOn: null,
  endsOn: null,
  applicationsOpen: false,
  evaluationMode: "AUTOMATIC",
  cancellationStartsOn: null,
  cancellationTerms: null,
  evaluationModeLocked: false,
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

    // Figma F5 (15398:536): one to-do card with the title and the count, no alert above it.
    expect(await screen.findByRole("heading", { name: "Application setup" })).toBeInTheDocument()
    expect(screen.getByText("Done: 0 / 2")).toBeInTheDocument()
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

  // Nav A (Figma F5 15398:536): the current step is the grey surface with the 4 × 24 orange bar and
  // one sentence; the card carries the 4 px to-do strip.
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

    expect(await screen.findByText("Done: 0 / 2")).toBeInTheDocument()
    expect(screen.queryByText("Done")).not.toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Term and price" }).closest("li")).toHaveAttribute(
      "aria-current",
      "step",
    )
  })

  it("offers one action: the step to do now", async () => {
    renderSetup(base)

    const addTerm = await screen.findByRole("link", { name: "Add a term and price" })
    expect(addTerm.className).toContain("bg-primary")
    expect(screen.queryByRole("link", { name: "Set capacity" })).not.toBeInTheDocument()
  })

  it("marks the finished step done and moves on to the capacity", async () => {
    renderSetup({ ...base, termCount: 1, missing: ["ROOM", "EVALUATION_MODE"] })

    expect(await screen.findByText("Done: 1 / 2")).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Term and price" }).closest("li")).toHaveTextContent(
      "Done",
    )
    expect(screen.getAllByText("Done")).toHaveLength(1)
    expect(screen.getByRole("heading", { name: "Capacity" }).closest("li")).toHaveAttribute(
      "aria-current",
      "step",
    )
    expect(screen.queryByRole("link", { name: "Add a term and price" })).not.toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Set capacity" }).className).toContain("bg-primary")
  })

  it("copies the application URL shown in the read-only field", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true })
    const success = vi.spyOn(notify, "success")
    renderSetup({
      ...base,
      termCount: 2,
      applicationsOpen: true,
      evaluationModePending: false,
      missing: [],
    })

    const field = await screen.findByRole("textbox", { name: "The application is available" })
    const link = `${window.location.origin}/apply/tok123`
    expect(field).toHaveValue(link.replace(/^https?:\/\//, ""))
    expect(screen.getByRole("link", { name: "Open page" })).toHaveAttribute("href", link)
    expect(screen.getAllByRole("button", { name: /Copy/ })).toHaveLength(1)
    await userEvent.click(screen.getByRole("button", { name: "Copy link" }))

    expect(writeText).toHaveBeenCalledWith(link)
    expect(success).toHaveBeenCalledWith("Link copied to the clipboard")
    expect(screen.getByText("The link is on the clipboard.")).toBeVisible()
  })

  // #863: the open overview says nothing about the evaluation mode; it is changed in the settings.
  it("does not show the evaluation mode once applications are open", async () => {
    renderSetup({ ...base, applicationsOpen: true, evaluationModePending: false, missing: [] })

    expect(
      await screen.findByRole("heading", { name: "The application is available" }),
    ).toBeInTheDocument()
    expect(screen.queryByText(/Evaluation mode|Automatic/)).not.toBeInTheDocument()
    expect(screen.queryByRole("link", { name: "Change" })).not.toBeInTheDocument()
  })

  it("shows two completed setup steps while the evaluation mode is still pending", async () => {
    renderSetup({ ...base, termCount: 1, missing: ["EVALUATION_MODE"] })

    const steps = await screen.findByRole("list", { name: "Application setup steps" })
    expect(steps.querySelectorAll("li")).toHaveLength(2)
    expect(steps.querySelector('[aria-current="step"]')).toBeNull()
    expect(screen.getByText("Done: 2 / 2")).toBeInTheDocument()
    expect(screen.queryByRole("radio")).not.toBeInTheDocument()
    expect(screen.queryByRole("link", { name: "Open page" })).not.toBeInTheDocument()
  })

  it("omits the saved mode and the change link when capacity is still missing", async () => {
    renderSetup({
      ...base,
      termCount: 1,
      evaluationMode: "MANUAL",
      evaluationModePending: false,
      missing: ["ROOM"],
    })

    expect(await screen.findByText("Done: 1 / 2")).toBeInTheDocument()
    expect(screen.queryByText(/Evaluation mode|Manual/)).not.toBeInTheDocument()
    expect(screen.queryByRole("link", { name: "Change" })).not.toBeInTheDocument()
  })
})
