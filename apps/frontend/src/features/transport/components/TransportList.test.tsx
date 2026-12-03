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

const ownParticipants = {
  ...listing.terms[0],
  name: "",
  kind: "OWN",
  participants: [
    { applicationId: "a1", name: "Jana Nováková", email: "jana@example.com", phone: null },
    { applicationId: "a2", name: "Petr Dvořák", email: "petr@example.com", phone: null },
  ],
}

function renderList(data = listing) {
  const fetchTransport = vi.spyOn(globalThis, "fetch").mockImplementation((request) => {
    const url = request instanceof Request ? request.url : String(request)
    return Promise.resolve(
      Response.json(url.endsWith("/own1/participants") ? ownParticipants : data),
    )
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
  })

  it("asks for an acknowledgement before deleting a transport that participants chose", async () => {
    renderList()
    const user = userEvent.setup()

    const actions = await screen.findByRole("button", {
      name: "Actions for transport Autobus z Prahy",
    })
    actions.focus()
    await user.keyboard("{Enter}")
    await user.click(await screen.findByRole("menuitem", { name: "Delete" }))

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
