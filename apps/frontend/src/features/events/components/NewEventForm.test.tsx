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

import { NewEventPage } from "@/features/events/components/NewEventForm"

function renderPage() {
  const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(() =>
    Promise.resolve(
      new Response(JSON.stringify({ organizations: [{ id: "o1", name: "Kemp Lipno" }] }), {
        headers: { "Content-Type": "application/json" },
      }),
    ),
  )
  const root = createRootRoute()
  const page = createRoute({ getParentRoute: () => root, path: "/", component: NewEventPage })
  const events = createRoute({ getParentRoute: () => root, path: "/organizer/events" })
  const router = createRouter({
    routeTree: root.addChildren([page, events]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  })
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return fetchMock
}

afterEach(() => vi.restoreAllMocks())

describe("NewEventPage", () => {
  it("asks for the name and sends nothing until it is filled in", async () => {
    const fetchMock = renderPage()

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
    const fetchMock = renderPage()
    const bodies: unknown[] = []
    fetchMock.mockImplementation(async (input) => {
      const request = input as Request
      if (request.method === "POST") bodies.push(await request.clone().json())
      return new Response(JSON.stringify({ organizations: [{ id: "o1", name: "Kemp Lipno" }] }), {
        headers: { "Content-Type": "application/json" },
      })
    })

    await userEvent.type(await screen.findByLabelText("Event name *"), "Kemp")
    await userEvent.click(screen.getByRole("checkbox", { name: "Economics" }))
    await userEvent.click(screen.getByRole("button", { name: "Create event" }))

    await waitFor(() => expect(bodies).toHaveLength(1))
    expect(bodies[0]).toMatchObject({
      name: "Kemp",
      modules: { payments: false, documentsLogistics: false, economics: true },
    })
  })
})
