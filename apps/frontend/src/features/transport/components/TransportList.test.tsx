import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { TransportList } from "@/features/transport/components/TransportList"

const bus = {
  id: "t1",
  kind: "SCHEDULED",
  name: "Autobus z Prahy",
  departurePlace: "Praha, Černý Most",
  departureAt: "2027-07-12T06:00:00.000Z",
  instructions: null,
  participantsCount: 24,
}
const own = {
  id: "own1",
  kind: "OWN",
  name: "",
  departurePlace: null,
  departureAt: null,
  instructions: "Parkoviště za bránou",
  participantsCount: 2,
}

const listing = {
  eventName: "Letní kemp",
  terms: [
    {
      termId: "term1",
      termName: "Letní týden",
      startsOn: "2027-07-12",
      endsOn: "2027-07-18",
      transports: [bus, own],
    },
    {
      termId: "term2",
      termName: null,
      startsOn: "2027-07-19",
      endsOn: "2027-07-25",
      transports: [bus],
    },
  ],
}

const busParticipants = {
  ...listing.terms[0],
  name: bus.name,
  kind: bus.kind,
  participants: [
    {
      applicationId: "a1",
      name: "Jana Test",
      email: "jana@example.com",
      phone: "+420 111 222 333",
    },
    { applicationId: "a2", name: "Adam Test", email: "adam@example.com", phone: null },
  ],
}

const ownParticipants = {
  ...listing.terms[0],
  name: "",
  kind: "OWN",
  participants: [
    { applicationId: "a1", name: "Jana Nováková", email: "jana@example.com", phone: null },
    { applicationId: "a2", name: "Petr Dvořák", email: "petr@example.com", phone: null },
  ],
}

function renderList(data = listing, preview = ownParticipants) {
  const fetchTransport = vi.spyOn(globalThis, "fetch").mockImplementation((request) => {
    const url = request instanceof Request ? request.url : String(request)
    if (url.endsWith("/term1/stay-changes")) {
      return Promise.resolve(
        Response.json([
          { applicationId: "a1", name: "Jana Test", kind: "ARRIVAL", at: "2027-07-12T13:15" },
          { applicationId: "a2", name: "Jana Test", kind: "DEPARTURE", at: "2027-07-17T09:30" },
          { applicationId: "a1", name: "Jana Test", kind: "DEPARTURE", at: "2027-07-18T16:45" },
        ]),
      )
    }
    if (url.endsWith("/own1/participants")) return Promise.resolve(Response.json(preview))
    if (url.endsWith("/t1/participants?forPrint=true")) {
      return Promise.resolve(Response.json(busParticipants))
    }
    return Promise.resolve(Response.json(data))
  })
  const root = createRootRoute()
  const page = createRoute({
    getParentRoute: () => root,
    path: "/",
    component: () => <TransportList eventId="e1" />,
  })
  const router = createRouter({
    routeTree: root.addChildren([page]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  })
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return fetchTransport
}

afterEach(() => vi.restoreAllMocks())

describe("TransportList", () => {
  it("lists the transport of a term, own transport only where it was added", async () => {
    const fetchTransport = renderList()

    const busDetails = await screen.findByRole("button", {
      name: /^Participants: 24.*Autobus z Prahy/,
    })
    expect(busDetails).toHaveAttribute("aria-expanded", "false")
    expect(screen.getByText("Praha, Černý Most")).toBeVisible()
    expect(screen.getByRole("heading", { name: "Own transport" })).toBeVisible()
    expect(fetchTransport).toHaveBeenCalledTimes(1)
    expect(screen.getAllByRole("button", { name: "Add transport" })).toHaveLength(1)
    expect(screen.queryByRole("button", { name: "Add own transport" })).not.toBeInTheDocument()
  })

  it("shows each application once with its late arrival and early departure", async () => {
    renderList()
    const user = userEvent.setup()
    await user.click(await screen.findByText("Late arrival and early departure"))
    expect(await screen.findByRole("columnheader", { name: "Late arrival" })).toBeVisible()
    expect(screen.getByRole("columnheader", { name: "Early departure" })).toBeVisible()
    const rows = screen.getAllByRole("row")
    expect(rows).toHaveLength(3)
    const [, first, second] = rows
    expect(
      within(first!)
        .getAllByRole("cell")
        .slice(1)
        .map((cell) => cell.querySelector("time")?.dateTime),
    ).toEqual(["2027-07-12T13:15", "2027-07-18T16:45"])
    expect(
      within(second!)
        .getAllByRole("cell")
        .slice(1)
        .map((cell) => cell.querySelector("time")?.dateTime),
    ).toEqual([undefined, "2027-07-17T09:30"])
  })

  it("keeps export available alongside the empty term's add action", async () => {
    renderList({ ...listing, terms: listing.terms.map((term) => ({ ...term, transports: [] })) })

    expect(await screen.findByRole("button", { name: "Export" })).toBeEnabled()
    expect(screen.getAllByRole("button", { name: "Add transport" })).toHaveLength(1)
  })

  it("opens the preview and allows keyboard access to the applications and full list", async () => {
    const fetchTransport = renderList()
    const user = userEvent.setup()
    const details = await screen.findByRole("button", { name: /^Participants: 2.*Own transport/ })
    expect(screen.queryByText("Jana Nováková")).not.toBeInTheDocument()
    details.focus()
    await user.keyboard("{Enter}")
    expect(details).toHaveAttribute("aria-expanded", "true")
    expect(fetchTransport).toHaveBeenCalledTimes(2)
    const jana = await screen.findByRole("link", { name: "Jana Nováková" })
    expect(jana).toHaveAttribute("href", "/organizer/events/e1/applications/a1")
    const petr = screen.getByRole("link", { name: "Petr Dvořák" })
    const link = screen.getByRole("link", { name: /^Show participants/ })
    expect(link).toHaveAttribute("href", "/organizer/events/e1/transport/own1/participants")
    expect(screen.queryByText("jana@example.com")).not.toBeInTheDocument()
    await user.tab()
    expect(
      screen.getByRole("button", { name: "Actions for transport Own transport" }),
    ).toHaveFocus()
    await user.tab()
    expect(jana).toHaveFocus()
    await user.tab()
    expect(petr).toHaveFocus()
    await user.tab()
    expect(link).toHaveFocus()
    const activated = vi.fn((event: MouseEvent) => event.preventDefault())
    link.addEventListener("click", activated)
    await user.keyboard("{Enter}")
    expect(activated).toHaveBeenCalledOnce()
    expect(details).toHaveAttribute("aria-expanded", "true")
    details.focus()
    await user.keyboard(" ")
    expect(details).toHaveAttribute("aria-expanded", "false")
  })

  it("moves keyboard focus from the top-right menu to the participant count on mobile", async () => {
    const media = { matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }
    vi.stubGlobal("matchMedia", () => media)
    try {
      renderList()
      const user = userEvent.setup()
      const menu = await screen.findByRole("button", {
        name: "Actions for transport Autobus z Prahy",
      })
      const count = screen.getByRole("button", { name: /^Participants: 24.*Autobus z Prahy/ })
      menu.focus()
      await user.tab()
      expect(count).toHaveFocus()
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it("shows eight preview participants on desktop and hides the last four on mobile", async () => {
    renderList(listing, {
      ...ownParticipants,
      participants: Array.from({ length: 10 }, (_, index) => ({
        applicationId: `preview-${index}`,
        name: `Preview ${index}`,
        email: `preview-${index}@example.test`,
        phone: null,
      })),
    })
    await userEvent.click(
      await screen.findByRole("button", { name: /^Participants: 2.*Own transport/ }),
    )
    const names = await screen.findAllByRole("link", { name: /^Preview / })
    expect(names).toHaveLength(8)
    expect(
      names.filter((link) => !link.closest("li")?.classList.contains("max-lg:hidden")),
    ).toHaveLength(4)
  })

  it("opens the edit form for the transport selected in the actions menu", async () => {
    renderList()
    const user = userEvent.setup()
    await user.click(
      await screen.findByRole("button", { name: "Actions for transport Autobus z Prahy" }),
    )
    await user.click(await screen.findByRole("menuitem", { name: "Edit" }))
    const dialog = await screen.findByRole("dialog", { name: "Edit transport" })
    expect(within(dialog).getByDisplayValue("Autobus z Prahy")).toBeVisible()
  })

  it("prints the people for just the scheduled transport with checkboxes and phone numbers", async () => {
    const print = vi.spyOn(window, "print").mockImplementation(() => undefined)
    renderList()
    const user = userEvent.setup()
    await user.click(
      await screen.findByRole("button", { name: "Actions for transport Own transport" }),
    )
    expect(screen.queryByRole("menuitem", { name: "Print list" })).not.toBeInTheDocument()
    await user.keyboard("{Escape}")
    await user.click(
      await screen.findByRole("button", { name: "Actions for transport Autobus z Prahy" }),
    )
    await user.click(screen.getByRole("menuitem", { name: "Print list" }))
    await waitFor(() => expect(print).toHaveBeenCalledOnce())

    const area = document.querySelector<HTMLElement>("[data-print-area]")!
    expect(area).toHaveTextContent("Transport participant list")
    expect(area).toHaveTextContent("Autobus z Prahy")
    expect(area).toHaveTextContent("Praha, Černý Most")
    expect(area).toHaveTextContent("Letní týden")
    expect(area).toHaveTextContent("Jana Test")
    expect(area).toHaveTextContent("+420 111 222 333")
    expect(area).toHaveTextContent("Adam Test")
    expect(area).toHaveTextContent("Participants: 2")
    expect(area).not.toHaveTextContent(/@example.com|Own transport/)
    expect(area.querySelectorAll("tbody td [aria-hidden=true]")).toHaveLength(2)
  })

  it("asks for an acknowledgement before deleting a transport that participants chose", async () => {
    renderList()
    const user = userEvent.setup()

    const actions = await screen.findByRole("button", {
      name: "Actions for transport Autobus z Prahy",
    })
    const details = screen.getByRole("button", { name: /^Participants: 24.*Autobus z Prahy/ })
    actions.focus()
    await user.keyboard("{Enter}")
    await user.click(await screen.findByRole("menuitem", { name: "Delete" }))
    expect(details).toHaveAttribute("aria-expanded", "false")

    expect(await screen.findByText(/24 participants chose this transport/)).toBeInTheDocument()
    const confirm = screen.getByRole("button", { name: "Delete transport" })
    expect(confirm).toBeDisabled()
    await user.click(screen.getByRole("checkbox"))
    expect(confirm).toBeEnabled()
  })
})

describe("TransportList add dialog", () => {
  it("offers own transport as a type of the one add flow, only while the term has none", async () => {
    renderList()
    const user = userEvent.setup()

    await user.click(await screen.findByRole("button", { name: "Add transport" }))
    // Term 1 already has own transport: no choice of type.
    expect(await screen.findByRole("dialog")).toBeInTheDocument()
    expect(screen.queryByRole("radio", { name: "Own transport" })).not.toBeInTheDocument()
  })
})
