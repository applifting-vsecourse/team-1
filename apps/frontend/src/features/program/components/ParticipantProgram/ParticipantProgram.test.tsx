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

import { ParticipantProgram } from "@/features/program/components/ParticipantProgram/ParticipantProgram"

vi.stubGlobal(
  "ResizeObserver",
  class {
    observe = vi.fn()
    unobserve = vi.fn()
    disconnect = vi.fn()
  },
)
Element.prototype.hasPointerCapture = () => false
Element.prototype.scrollIntoView = vi.fn()

const term = (id: string, name: string, startsOn: string, blocks: unknown[]) => ({
  termId: id,
  termName: name,
  startsOn,
  endsOn: "2027-07-18",
  blocks,
})
const block = {
  id: "b1",
  date: "2027-07-13",
  startTime: "10:00",
  endTime: "12:00",
  name: "Dílny",
  place: "Chata A–C",
  description: "Výroba suvenýrů a hudební dílna",
}

function renderPage(terms: unknown[]) {
  vi.spyOn(globalThis, "fetch").mockResolvedValue(
    new Response(
      JSON.stringify({ participantName: "Jana Nováková", eventName: "Letní kemp", terms }),
      { headers: { "Content-Type": "application/json" } },
    ),
  )
  const root = createRootRoute()
  const page = createRoute({
    getParentRoute: () => root,
    path: "/",
    component: () => <ParticipantProgram applicationId="a1" />,
  })
  const detail = createRoute({
    getParentRoute: () => root,
    path: "/participant/applications/$applicationId",
    component: () => <p>Application detail</p>,
  })
  const router = createRouter({
    routeTree: root.addChildren([page, detail]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  })
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
}

let isCompact = false
vi.stubGlobal("matchMedia", () => ({
  matches: isCompact,
  addEventListener: vi.fn(),
  removeEventListener: vi.fn(),
}))

afterEach(() => {
  isCompact = false
  vi.restoreAllMocks()
})

describe("ParticipantProgram", () => {
  it("draws the calendar of the term and opens a block read-only", async () => {
    renderPage([term("t1", "Letní týden", "2027-07-12", [block])])
    expect(await screen.findByText("Dílny")).toBeInTheDocument()
    const calendar = screen.getByRole("region", { name: "Program calendar" })
    expect(within(calendar).getAllByRole("heading")).toHaveLength(7)
    expect(within(calendar).queryByText("Blocks: 1")).not.toBeInTheDocument()
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument()
    await userEvent.click(within(calendar).getByRole("button", { name: "Show details of Dílny" }))
    const dialog = await screen.findByRole("dialog")
    expect(within(dialog).getByText("Výroba suvenýrů a hudební dílna")).toBeInTheDocument()
    expect(within(dialog).queryByRole("button", { name: "Edit" })).not.toBeInTheDocument()
    expect(within(dialog).queryByRole("button", { name: "Delete block" })).not.toBeInTheDocument()
  })

  it("lists every day of the term under each other on a phone", async () => {
    isCompact = true
    renderPage([
      term("t1", "Letní týden", "2027-07-12", [
        block,
        { ...block, id: "short", startTime: "10:05", endTime: "10:10", name: "Briefing" },
        { ...block, id: "next", date: "2027-07-14", name: "Oběd", place: null },
      ]),
    ])
    const list = await screen.findByRole("region", { name: "Program calendar" })
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument()
    expect(within(list).getAllByRole("heading")).toHaveLength(7)
    expect(within(list).getByText("Blocks: 2")).toBeInTheDocument()
    expect(within(list).getAllByText("Blocks: 0")).toHaveLength(5)

    const workshop = screen.getByRole("button", { name: /Show details of Dílny/ })
    expect(workshop).toHaveTextContent("10:00")
    expect(workshop).toHaveTextContent("12:00")
    expect(workshop).toHaveTextContent("Chata A–C")
    expect(screen.getByRole("button", { name: /Show details of Oběd/ })).toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: /Show details of Briefing/ }))
    const dialog = await screen.findByRole("dialog", { name: "Briefing" })
    expect(within(dialog).getByText("Výroba suvenýrů a hudební dílna")).toBeInTheDocument()
    expect(within(dialog).queryByRole("button", { name: "Edit" })).not.toBeInTheDocument()
  })

  it("switches between several terms", async () => {
    renderPage([
      term("t1", "První týden", "2027-07-12", [block]),
      term("t2", "Druhý týden", "2027-07-19", []),
    ])
    expect(await screen.findByText("Dílny")).toBeInTheDocument()
    await userEvent.click(screen.getByRole("combobox", { name: "Term" }))
    await userEvent.click(await screen.findByRole("option", { name: /Druhý týden/ }))
    expect(await screen.findByText("The program is not published yet.")).toBeInTheDocument()
    expect(screen.queryByText("Dílny")).not.toBeInTheDocument()
  })

  it("says the program is not published when there is no confirmed term", async () => {
    renderPage([])
    expect(await screen.findByText("The program is not published yet.")).toBeInTheDocument()
  })
})
