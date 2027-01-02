import { focusManager, QueryClient, QueryClientProvider } from "@tanstack/react-query"
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router"
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, onTestFinished, vi } from "vitest"

import { i18n } from "@/i18n"
import { notify } from "@/lib/notify"
import { spreadsheetDateTime } from "@/lib/spreadsheet-date"

import { transportKeys } from "@/features/transport/api/transport"
import { TransportList } from "@/features/transport/components/TransportList/TransportList"

const { writeXlsxFile } = vi.hoisted(() => ({
  writeXlsxFile:
    vi.fn<(sheets: { sheet: string; data: unknown[][] }[]) => { toFile: () => Promise<void> }>(),
}))
vi.mock("write-excel-file/browser", () => ({ default: writeXlsxFile }))

const bus = {
  id: "t1",
  kind: "SCHEDULED",
  name: "Autobus z Prahy",
  departurePlace: "Praha, Černý Most",
  departureAt: "2027-07-12T06:00:00.000Z",
  instructions: null,
  participantsCount: 24,
  capacity: 45,
  exceededBy: 0,
  exceededByNextChoice: 0,
  absent: [
    { applicationId: "a3", name: "Tereza Test", reason: "LATE_ARRIVAL", at: "2027-07-12T18:30" },
    { applicationId: "a4", name: "Nela Test", reason: "NOT_CHOSEN", at: null },
  ],
}
const own = {
  id: "own1",
  kind: "OWN",
  name: "",
  departurePlace: null,
  departureAt: null,
  instructions: "Parkoviště za bránou",
  participantsCount: 2,
  capacity: null,
  exceededBy: 0,
  exceededByNextChoice: 0,
  absent: [],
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
      transports: [{ ...bus, instructions: "Meet at the main gate" }],
    },
  ],
}

const busParticipants = {
  ...listing.terms[0],
  name: bus.name,
  kind: bus.kind,
  capacity: bus.capacity,
  taken: 24,
  exceededBy: 0,
  absent: [
    {
      applicationId: "a3",
      name: "Tereza Test",
      phone: "+420 333",
      reason: "LATE_ARRIVAL",
      at: "2027-07-12T18:30",
    },
    { applicationId: "a4", name: "Nela Test", phone: null, reason: "NOT_CHOSEN", at: null },
  ],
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
  capacity: null,
  taken: 0,
  exceededBy: 0,
  absent: [],
  participants: [
    { applicationId: "a1", name: "Jana Nováková", email: "jana@example.com", phone: null },
    { applicationId: "a2", name: "Petr Dvořák", email: "petr@example.com", phone: null },
  ],
}

const rosterParticipants = [
  { applicationId: "a1", name: "Jana Nováková", transportId: own.id, isEditable: true },
  { applicationId: "a2", name: "Petr Dvořák", transportId: null, isEditable: true },
  { applicationId: "a3", name: "Nela Test", transportId: bus.id, isEditable: true },
]

function renderList(
  data: object = listing,
  preview: object = ownParticipants,
  isRosterEditable = true,
  initialTermId?: string,
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } }),
) {
  let participants = rosterParticipants.map((participant) => ({
    ...participant,
    isEditable: isRosterEditable,
  }))

  const fetchTransport = vi.spyOn(globalThis, "fetch").mockImplementation(async (request) => {
    const url = request instanceof Request ? request.url : String(request)
    if (url.endsWith("/term1/participants/assignment-preview")) {
      return Response.json({ replacedCount: 1, exceededBy: 2 })
    }
    if (url.endsWith("/term1/participants")) {
      if (request instanceof Request && request.method === "PUT") {
        const { applicationIds, transportId } = (await request.json()) as {
          applicationIds: string[]
          transportId: string
        }
        participants = participants.map((participant) =>
          applicationIds.includes(participant.applicationId)
            ? { ...participant, transportId }
            : participant,
        )
        return new Response(null, { status: 204 })
      }
      return Response.json({ participants, isEditable: isRosterEditable })
    }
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
    if (url.includes("/t1/participants")) {
      return Promise.resolve(Response.json(busParticipants))
    }
    return Promise.resolve(Response.json(data))
  })
  const root = createRootRoute()
  const page = createRoute({
    getParentRoute: () => root,
    path: "/",
    validateSearch: (search: { term?: string }) => search,
    component: function Page() {
      const { term }: { term?: string } = page.useSearch()
      const navigate = page.useNavigate()
      return (
        <TransportList
          eventId="e1"
          termId={term}
          onTermChange={(next) => void navigate({ search: { term: next }, replace: true })}
        />
      )
    },
  })
  const history = createMemoryHistory({
    initialEntries: [initialTermId ? `/?term=${initialTermId}` : "/"],
  })
  const router = createRouter({ routeTree: root.addChildren([page]), history })
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return Object.assign(fetchTransport, { history })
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

  it("opens on the term of the link from the overview", async () => {
    renderList(listing, ownParticipants, true, "term2")

    // Only the first term has own transport.
    expect(await screen.findByRole("heading", { name: "Autobus z Prahy" })).toBeVisible()
    expect(screen.queryByRole("heading", { name: "Own transport" })).not.toBeInTheDocument()
  })

  it("falls back to the first term when the address names an unknown one", async () => {
    renderList(listing, ownParticipants, true, "gone")

    expect(await screen.findByRole("heading", { name: "Own transport" })).toBeVisible()
  })

  it("writes the chosen term to the address, so a reload shows the same one", async () => {
    const { history } = renderList()
    const user = userEvent.setup()

    await user.click(await screen.findByRole("combobox", { name: /Term/ }))
    await user.click(await screen.findByRole("option", { name: /19–25 Jul 2027/ }))

    await waitFor(() => expect(history.location.search).toBe("?term=term2"))
  })

  it("keeps the transport details stable while its summary text is selected", async () => {
    renderList()
    const user = userEvent.setup()
    const details = await screen.findByRole("button", {
      name: /^Participants: 24.*Autobus z Prahy/,
    })
    const departure = screen.getByText("Praha, Černý Most")
    const selection = document.getSelection()!
    onTestFinished(() => selection.removeAllRanges())

    selection.selectAllChildren(departure)
    expect(selection.toString()).toBe("Praha, Černý Most")
    fireEvent.click(departure)
    expect(details).toHaveAttribute("aria-expanded", "false")

    selection.removeAllRanges()
    await user.click(screen.getByRole("heading", { name: "Autobus z Prahy" }))
    expect(details).toHaveAttribute("aria-expanded", "true")

    selection.selectAllChildren(departure)
    fireEvent.click(departure)
    expect(details).toHaveAttribute("aria-expanded", "true")

    details.focus()
    await user.keyboard("{Enter}")
    expect(details).toHaveAttribute("aria-expanded", "false")
  })

  it("shows the capacity and lists only participants riding this transport", async () => {
    renderList({ ...listing, terms: [listing.terms[0]!] })

    expect(await screen.findByText("Capacity: 45")).toBeVisible()
    // Only the scheduled ride has a capacity.
    expect(screen.getAllByText(/^Capacity:/)).toHaveLength(1)
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: /^Participants: 24.*Autobus z Prahy/ }))
    expect(await screen.findByRole("link", { name: "Adam Test" })).toBeVisible()
    expect(screen.queryByRole("heading", { name: /Not taking this ride/ })).not.toBeInTheDocument()
    expect(screen.queryByRole("link", { name: "Tereza Test" })).not.toBeInTheDocument()
  })

  it("flags a ride that has more people than its capacity and leaves the others alone", async () => {
    const over = { ...bus, participantsCount: 47, exceededBy: 2 }
    renderList({ ...listing, terms: [{ ...listing.terms[0]!, transports: [over, own] }] })

    const warning = await screen.findByRole("button", { name: "Over capacity: 2" })
    expect(screen.getAllByRole("button", { name: /^Over capacity:/ })).toHaveLength(1)
    await userEvent.setup().click(warning)
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Over capacity: 2")
    expect(
      screen.getByRole("button", { name: /^Participants: 47.*Autobus z Prahy/ }),
    ).toHaveAttribute("aria-expanded", "false")
  })

  it("marks the term with a ride over capacity in the term switcher", async () => {
    const over = { ...bus, participantsCount: 47, exceededBy: 2 }
    renderList({
      ...listing,
      terms: [{ ...listing.terms[0]!, transports: [over, own] }, listing.terms[1]!],
    })

    const field = await screen.findByRole("combobox", { name: /Term/ })
    expect(within(field).getByRole("img", { name: "Capacity exceeded" })).toBeVisible()
    expect(field).not.toHaveTextContent("Capacity exceeded")
    await userEvent.setup().click(field)
    expect(screen.getByRole("option", { name: /Capacity exceeded/ })).not.toHaveTextContent(
      "Capacity exceeded",
    )
    expect(screen.getAllByRole("option", { name: /Capacity exceeded/ })).toHaveLength(1)
    // jsdom has no layout: without this class a long name without spaces pushes the icon away.
    const option = screen.getByRole("option", { name: /Capacity exceeded/ })
    expect(within(option).getByText(/Jul/)).toHaveClass("wrap-anywhere")
  })

  it("keeps no rides once left, so a return from the overview never shows a stale excess", async () => {
    const client = new QueryClient()
    renderList(listing, ownParticipants, true, undefined, client)
    await screen.findByRole("heading", { name: "Autobus z Prahy" })

    cleanup()

    await waitFor(() => expect(client.getQueryData(transportKeys.event("e1"))).toBeUndefined())
  })

  it("abandons a load still running when left, so a return asks for fresh rides", async () => {
    const client = new QueryClient()
    const fetchTransport = renderList(listing, ownParticipants, true, undefined, client)
    fetchTransport.mockReturnValue(new Promise(vi.fn()))
    await waitFor(() => expect(fetchTransport).toHaveBeenCalledTimes(1))

    cleanup()
    renderList(listing, ownParticipants, true, undefined, client)

    expect(await screen.findByRole("heading", { name: "Autobus z Prahy" })).toBeVisible()
  })

  it("drops a first load answered after midnight with yesterday's excess", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-07-18T21:59:30Z") })
    onTestFinished(() => void vi.useRealTimers())
    const fetchTransport = renderList()
    const fresh = fetchTransport.getMockImplementation()!
    const { promise: stale, resolve } = Promise.withResolvers<Response>()
    fetchTransport.mockReturnValueOnce(stale)
    await waitFor(() => expect(fetchTransport).toHaveBeenCalledTimes(1))

    vi.setSystemTime(new Date("2027-07-18T22:00:30Z"))
    fetchTransport.mockImplementation(fresh)
    fireEvent.focus(window)
    resolve(
      Response.json({
        ...listing,
        terms: [{ ...listing.terms[0]!, transports: [{ ...bus, name: "Yesterday's ride" }] }],
      }),
    )

    expect(await screen.findByRole("heading", { name: "Autobus z Prahy" })).toBeVisible()
    expect(screen.queryByText("Yesterday's ride")).not.toBeInTheDocument()
  })

  it("hides the excess of a term that ended at midnight even when the refresh fails", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-07-18T21:59:30Z") })
    onTestFinished(() => void vi.useRealTimers())
    const over = { ...bus, participantsCount: 47, exceededBy: 2 }
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const fetchTransport = renderList(
      {
        ...listing,
        terms: [
          { ...listing.terms[0]!, transports: [over, own] },
          { ...listing.terms[1]!, transports: [over] },
        ],
      },
      ownParticipants,
      true,
      undefined,
      client,
    )
    expect(await screen.findByRole("button", { name: "Over capacity: 2" })).toBeVisible()

    vi.setSystemTime(new Date("2027-07-18T22:00:30Z"))
    fetchTransport.mockImplementation(() => Promise.resolve(Response.json({}, { status: 503 })))
    fireEvent.focus(window)

    await waitFor(() =>
      expect(client.getQueryState(transportKeys.event("e1"))?.status).toBe("error"),
    )
    expect(screen.getByRole("heading", { name: "Autobus z Prahy" })).toBeVisible()
    expect(screen.queryByRole("button", { name: /^Over capacity:/ })).not.toBeInTheDocument()
    // The term that still runs keeps its warning.
    const user = userEvent.setup()
    await user.click(screen.getByRole("combobox", { name: /Term/ }))
    await user.click(await screen.findByRole("option", { name: /19–25 Jul 2027/ }))
    expect(await screen.findByRole("button", { name: "Over capacity: 2" })).toBeVisible()
  })

  it("closes a bulk assignment of a term that ended at midnight even when the refresh fails", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-07-18T21:59:30Z") })
    onTestFinished(() => void vi.useRealTimers())
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const fetchTransport = renderList(listing, ownParticipants, true, undefined, client)
    const user = userEvent.setup()
    await user.click(await screen.findByRole("radio", { name: "Participants" }))
    await user.click(await screen.findByRole("checkbox", { name: /Select all in filter/ }))
    await user.click(screen.getByRole("button", { name: "Assign transport" }))
    const dialog = within(await screen.findByRole("dialog"))
    await user.click(dialog.getByRole("combobox", { name: "Transport" }))
    await user.click(await screen.findByRole("option", { name: /Autobus z Prahy/ }))
    expect(await dialog.findByRole("alert")).toBeVisible()

    vi.setSystemTime(new Date("2027-07-18T22:00:30Z"))
    fetchTransport.mockImplementation(() => Promise.resolve(Response.json({}, { status: 503 })))
    fireEvent.focus(window)

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    expect(screen.queryByText(/^Over capacity:/)).not.toBeInTheDocument()
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument()
  })

  it("leaves the term switcher unmarked while no ride is over capacity", async () => {
    renderList()

    await screen.findByRole("heading", { name: "Autobus z Prahy" })
    expect(screen.queryByRole("img", { name: "Capacity exceeded" })).not.toBeInTheDocument()
  })

  it("leaves no empty capacity column on a card without capacity", async () => {
    renderList({
      ...listing,
      terms: [{ ...listing.terms[0]!, transports: [{ ...bus, capacity: null, absent: [] }] }],
    })

    await screen.findByText("Autobus z Prahy")
    expect(screen.queryByText(/^Capacity:/)).not.toBeInTheDocument()
    expect(document.querySelector("[class*='_auto_auto_auto']")).toBeNull()
  })

  it("shows each application once with its late arrival and early departure", async () => {
    renderList()
    const user = userEvent.setup()
    await user.click(await screen.findByText("Arrivals and departures"))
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

  it("exports the rides of the term and who takes them", async () => {
    writeXlsxFile.mockReturnValue({ toFile: () => Promise.resolve() })
    renderList()
    await userEvent.click(await screen.findByRole("button", { name: "Export" }))

    await waitFor(() => expect(writeXlsxFile).toHaveBeenCalledOnce())
    const [rides, people] = writeXlsxFile.mock.calls[0]![0]
    const texts = (row: unknown[]) => row.map((cell) => (cell as { value: string }).value)
    const term = expect.stringContaining("Letní týden") as string
    expect(texts(rides!.data[0]!)).toEqual([
      "Term",
      "Name",
      "Departure",
      "Departure place",
      "Participants",
    ])
    expect(rides!.data.slice(1)).toEqual([
      [term, bus.name, spreadsheetDateTime(bus.departureAt), bus.departurePlace, 2],
      [term, "Own transport", null, null, 2],
    ])
    expect(texts(people!.data[0]!)).toEqual(["Term", "Transport", "Name", "E-mail", "Phone"])
    expect(people!.data[1]).toEqual([
      term,
      bus.name,
      "Jana Test",
      "jana@example.com",
      "+420 111 222 333",
    ])
    expect(people!.data).toHaveLength(5)
  })

  it("keeps export available alongside the empty term's add action", async () => {
    renderList({ ...listing, terms: listing.terms.map((term) => ({ ...term, transports: [] })) })

    expect(await screen.findByRole("button", { name: "Export" })).toBeEnabled()
    expect(screen.getAllByRole("button", { name: "Add transport" })).toHaveLength(1)
  })

  it("opens the ride and allows keyboard access to applications", async () => {
    const fetchTransport = renderList()
    const user = userEvent.setup()
    const details = await screen.findByRole("button", { name: /^Participants: 2.*Own transport/ })
    expect(screen.queryByText("Jana Nováková")).not.toBeInTheDocument()
    details.focus()
    await user.keyboard("{Enter}")
    expect(details).toHaveAttribute("aria-expanded", "true")
    expect(fetchTransport).toHaveBeenCalledTimes(2)
    const jana = await screen.findByRole("link", { name: "Jana Nováková" })
    expect(jana).toHaveAttribute("href", "/organizer/events/e1/applications/a1?from=transport")
    const petr = screen.getByRole("link", { name: "Petr Dvořák" })
    expect(screen.getAllByText("Phone")[0]).toBeVisible()
    expect(screen.queryByText("jana@example.com")).not.toBeInTheDocument()
    await user.tab()
    expect(
      screen.getByRole("button", { name: "Actions for transport Own transport" }),
    ).toHaveFocus()
    await user.tab()
    expect(jana).toHaveFocus()
    await user.tab()
    expect(petr).toHaveFocus()
    expect(details).toHaveAttribute("aria-expanded", "true")
    details.focus()
    await user.keyboard(" ")
    expect(details).toHaveAttribute("aria-expanded", "false")
  })

  it("moves keyboard focus from the menu through the warning to the participants on mobile", async () => {
    const media = { matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }
    vi.stubGlobal("matchMedia", () => media)
    try {
      const over = { ...bus, participantsCount: 47, exceededBy: 2 }
      renderList({ ...listing, terms: [{ ...listing.terms[0]!, transports: [over] }] })
      const user = userEvent.setup()
      const menu = await screen.findByRole("button", {
        name: "Actions for transport Autobus z Prahy",
      })
      const count = screen.getByRole("button", { name: /^Participants: 47.*Autobus z Prahy/ })
      menu.focus()
      await user.tab()
      expect(screen.getByRole("button", { name: "Over capacity: 2" })).toHaveFocus()
      await user.tab()
      expect(count).toHaveFocus()
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it("lists every participant and phone without a second disclosure", async () => {
    renderList(listing, {
      ...ownParticipants,
      participants: Array.from({ length: 10 }, (_, index) => ({
        applicationId: `preview-${index}`,
        name: `Preview ${index}`,
        email: `preview-${index}@example.test`,
        phone: index === 9 ? "+420 123 456 789" : null,
      })),
    })
    await userEvent.click(
      await screen.findByRole("button", { name: /^Participants: 2.*Own transport/ }),
    )
    const names = await screen.findAllByRole("link", { name: /^Preview / })
    expect(names).toHaveLength(10)
    expect(screen.getByText("+420 123 456 789")).toBeVisible()
    expect(screen.getAllByRole("cell", { name: "—" })).toHaveLength(9)
  })

  it("names the ride in its menu and separates printing from editing", async () => {
    renderList()
    await userEvent
      .setup()
      .click(await screen.findByRole("button", { name: "Actions for transport Autobus z Prahy" }))
    const menu = await screen.findByRole("menu")
    expect(within(menu).getByText("Autobus z Prahy")).toBeVisible()
    expect(
      [...menu.querySelectorAll("[role=menuitem], [role=separator]")].map(
        (item) => item.textContent,
      ),
    ).toEqual(["Edit", "Print", "", "Delete"])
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
    expect(screen.queryByRole("menuitem", { name: "Print" })).not.toBeInTheDocument()
    await user.keyboard("{Escape}")
    await user.click(
      await screen.findByRole("button", { name: "Actions for transport Autobus z Prahy" }),
    )
    await user.click(screen.getByRole("menuitem", { name: "Print" }))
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
    // Only the people who are expected on the ride get a checkbox.
    expect(area.querySelectorAll("tbody td [aria-hidden=true]")).toHaveLength(2)
    expect(area).toHaveTextContent("Mon 12 Jul 2027")
    expect(area).toHaveTextContent("Participants: 2 · Capacity: 45 · Registered: 24")
    expect(area).toHaveTextContent("Not taking this ride: 2")
    expect(area).toHaveTextContent("NameParticipant phoneReason")
    expect(area).toHaveTextContent(/Tereza Test\+420 333Arrives later · Mon.*18:30/)
    expect(area).toHaveTextContent("Nela Test—No transport chosen")
    // The heading is part of the table head, so it repeats on every page.
    expect(area.querySelector("thead h2")).toHaveTextContent("Transport participant list")
    expect(document.body.innerHTML).toContain('counter(page) " of " counter(pages)')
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

    expect(await screen.findByText(/Chosen by participants: 24/)).toHaveTextContent(
      "Only applicants whose application is linked to an account will receive an in-app notification.",
    )
    const confirm = screen.getByRole("button", { name: "Delete transport" })
    expect(confirm).toBeDisabled()
    await user.click(screen.getByRole("checkbox"))
    expect(confirm).toBeEnabled()
  })
})

describe("TransportList capacity", () => {
  const openEdit = async (name: string) => {
    const user = userEvent.setup()
    await user.click(await screen.findByRole("button", { name: `Actions for transport ${name}` }))
    await user.click(await screen.findByRole("menuitem", { name: "Edit" }))
    return { user, dialog: within(await screen.findByRole("dialog")) }
  }

  it("rejects a capacity that is not a positive whole number, then saves a valid one", async () => {
    const fetchTransport = renderList()
    const { user, dialog } = await openEdit("Autobus z Prahy")
    expect(dialog.queryByRole("radio", { name: "Own transport" })).not.toBeInTheDocument()
    expect(dialog.getByText("* Required fields.")).toBeVisible()
    await user.click(dialog.getByRole("button", { name: "Capacity and instructions" }))
    const capacity = dialog.getByRole("textbox", { name: "Transport capacity" })
    expect(capacity).toHaveValue("45")

    for (const invalid of ["0", "-3", "abc", "2.5"]) {
      await user.clear(capacity)
      await user.type(capacity, invalid)
      await user.click(dialog.getByRole("button", { name: "Save transport" }))
      expect(await dialog.findByText("Enter a whole number greater than 0.")).toBeVisible()
    }
    const saved = () =>
      fetchTransport.mock.calls
        .map(([request]) => request as Request)
        .filter((request) => request.method === "PUT")
    expect(saved()).toHaveLength(0)

    await user.clear(capacity)
    await user.type(capacity, "3")
    const body = vi.spyOn(JSON, "stringify")
    await user.click(dialog.getByRole("button", { name: "Save transport" }))
    await waitFor(() => expect(saved()).toHaveLength(1))
    expect(body).toHaveBeenCalledWith(expect.objectContaining({ capacity: 3 }))
  })

  it("has no capacity field for own transport", async () => {
    renderList()
    const { dialog } = await openEdit("Own transport")

    expect(screen.getByRole("dialog", { name: "Edit own transport" })).toBeVisible()
    expect(screen.getByRole("dialog")).not.toHaveTextContent("Letní týden")
    expect(dialog.queryByRole("textbox", { name: "Transport capacity" })).not.toBeInTheDocument()
  })
})

describe("TransportList add dialog", () => {
  it("validates the departure step and retains it on returning from the last step", async () => {
    const fetchTransport = renderList()
    const user = userEvent.setup()
    await user.click(await screen.findByRole("button", { name: "Add transport" }))
    const dialog = within(await screen.findByRole("dialog"))
    await user.click(dialog.getByRole("button", { name: "Next" }))
    await user.click(dialog.getByRole("button", { name: "Next" }))
    expect(await dialog.findByText("Enter a valid date and time.")).toBeVisible()
    expect(dialog.getByText("Step 2 of 3 · Departure")).toBeVisible()
    expect(dialog.queryByLabelText("Transport capacity")).not.toBeInTheDocument()

    await user.type(dialog.getByLabelText("Name *"), "Test ride")
    await user.type(dialog.getByLabelText("Meeting point *"), "Railway station")
    await user.type(dialog.getByLabelText("Departure date and time *"), "12/07/2027 08:00")
    await user.click(dialog.getByRole("button", { name: "Next" }))
    expect(await dialog.findByText("Step 3 of 3 · Capacity and instructions")).toBeVisible()
    expect(dialog.getByText("Organized transport · Test ride")).toBeVisible()
    await user.type(dialog.getByLabelText("Transport capacity"), "40")
    await user.dblClick(dialog.getByRole("button", { name: "Back" }))
    expect(dialog.getByLabelText("Name *")).toHaveValue("Test ride")
    await user.dblClick(dialog.getByRole("button", { name: "Back" }))
    expect(screen.getByRole("dialog")).toHaveTextContent("Step 1 of 3 · Type")
    await user.click(dialog.getByRole("button", { name: "Next" }))
    await user.click(dialog.getByRole("button", { name: "Next" }))
    expect(await dialog.findByLabelText("Transport capacity")).toHaveValue("40")
    expect(
      fetchTransport.mock.calls.some(([request]) => (request as Request).method === "POST"),
    ).toBe(false)
  })

  it("copies participant instructions from the selected ride", async () => {
    renderList()
    const user = userEvent.setup()
    await user.click(await screen.findByRole("button", { name: "Add transport" }))
    const dialog = within(await screen.findByRole("dialog"))
    await user.click(dialog.getByRole("combobox", { name: "Copy from existing transport" }))
    await user.click(await screen.findByRole("option", { name: /Autobus z Prahy/ }))
    await user.click(dialog.getByRole("button", { name: "Next" }))
    await user.type(dialog.getByLabelText("Departure date and time *"), "12/07/2027 08:00")
    await user.click(dialog.getByRole("button", { name: "Next" }))
    expect(
      await dialog.findByLabelText("Instructions for participants on this transport"),
    ).toHaveValue("Meet at the main gate")
  })

  it("offers own transport as a type of the one add flow, only while the term has none", async () => {
    renderList()
    const user = userEvent.setup()

    await user.click(await screen.findByRole("button", { name: "Add transport" }))
    // Term 1 already has own transport: no choice of type.
    expect(await screen.findByRole("dialog")).toBeInTheDocument()
    expect(screen.queryByRole("radio")).not.toBeInTheDocument()
    expect(screen.getByRole("combobox", { name: "Copy from existing transport" })).toBeVisible()
  })

  it("skips the type step when there is nothing to choose", async () => {
    renderList({ ...listing, terms: [listing.terms[0]] })
    const user = userEvent.setup()

    await user.click(await screen.findByRole("button", { name: "Add transport" }))
    const dialog = within(await screen.findByRole("dialog"))

    expect(dialog.getByText("Step 1 of 2 · Departure")).toBeVisible()
    expect(dialog.queryByRole("button", { name: "Back" })).not.toBeInTheDocument()
    expect(dialog.getByRole("button", { name: "Cancel" })).toBeVisible()
  })
})

describe("TransportList term participants", () => {
  it("shows a no-op bulk destination as disabled", async () => {
    renderList()
    const user = userEvent.setup()
    await user.click(await screen.findByRole("radio", { name: "Participants" }))
    const row = await screen.findByRole("row", { name: /Jana Nováková/ })
    await user.click(within(row).getByRole("checkbox"))
    await user.click(screen.getByRole("button", { name: "Assign transport" }))
    const dialog = within(await screen.findByRole("dialog"))
    await user.click(dialog.getByRole("combobox", { name: "Transport" }))
    const current = await screen.findByRole("option", { name: /Own transport/ })
    expect(current).toBeVisible()
    expect(current).toHaveAccessibleName(/Own transport · Already selected/)
    expect(screen.getAllByText(/Already selected/)).toHaveLength(1)
    expect(current).toHaveAttribute("aria-disabled", "true")
    await user.click(screen.getByRole("option", { name: /Autobus z Prahy/ }))
    expect(await dialog.findByText("Replaced choices: 1")).toBeVisible()
  })

  it("keeps all bulk destinations enabled for participants on different transports", async () => {
    renderList()
    const user = userEvent.setup()
    await user.click(await screen.findByRole("radio", { name: "Participants" }))
    const ownRow = await screen.findByRole("row", { name: /Jana Nováková/ })
    const busRow = screen.getByRole("row", { name: /Nela Test/ })
    await user.click(within(ownRow).getByRole("checkbox"))
    await user.click(within(busRow).getByRole("checkbox"))
    await user.click(screen.getByRole("button", { name: "Assign transport" }))

    const dialog = within(await screen.findByRole("dialog"))
    expect(dialog.getByText("Selected: 2")).toBeVisible()
    await user.click(dialog.getByRole("combobox", { name: "Transport" }))

    const options = within(await screen.findByRole("listbox"))
    expect(options.queryByText(/Already selected/)).not.toBeInTheDocument()
    expect(options.getByRole("option", { name: /Own transport/ })).not.toHaveAttribute(
      "aria-disabled",
      "true",
    )
    expect(options.getByRole("option", { name: /Autobus z Prahy/ })).not.toHaveAttribute(
      "aria-disabled",
      "true",
    )
  })

  it("counts replaced choices separately from unchanged and first-time choices", async () => {
    renderList()
    const info = vi.spyOn(notify, "info")
    const user = userEvent.setup()
    await user.click(await screen.findByRole("radio", { name: "Participants" }))
    expect(await screen.findByRole("heading", { name: "Confirmed participants: 3" })).toBeVisible()
    expect(screen.getByText("Not chosen: 1")).toBeVisible()
    await user.click(screen.getByRole("checkbox", { name: /Select all in filter/ }))
    await user.click(screen.getByRole("button", { name: "Assign transport" }))
    const dialog = within(await screen.findByRole("dialog"))
    expect(dialog.getByText("Selected: 3")).toBeVisible()
    await user.click(dialog.getByRole("combobox", { name: "Transport" }))
    await user.click(await screen.findByRole("option", { name: /Autobus z Prahy/ }))
    expect(await dialog.findByText("Replaced choices: 1")).toBeVisible()
    expect(dialog.getByRole("alert")).toBeVisible()
    await user.click(dialog.getByRole("button", { name: "Assign transport" }))
    expect(await screen.findByText("Not chosen: 0")).toBeVisible()
    for (const row of screen.getAllByRole("row")) {
      expect(row).not.toHaveAttribute("data-state", "selected")
    }
    expect(screen.getByRole("combobox", { name: "Transport for Jana Nováková" })).toHaveTextContent(
      bus.name,
    )
    expect(info).not.toHaveBeenCalled()
  })

  it("shows ended terms without selection or editors", async () => {
    renderList(listing, ownParticipants, false)
    const user = userEvent.setup()
    await user.click(await screen.findByRole("radio", { name: "Participants" }))
    expect(await screen.findByRole("alert")).toHaveTextContent("The term is over")
    expect(screen.getByRole("table", { name: "Confirmed participants: 3" })).toHaveTextContent(
      "Own transport",
    )
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument()
    expect(screen.getAllByRole("combobox")).toHaveLength(1)
  })

  it("reads the list and the rides again when the selection changed under the dialog", async () => {
    const fetchTransport = renderList()
    const respond = fetchTransport.getMockImplementation()!
    // Petr cancels and the bus is deleted after the dialog has opened.
    let isStale = false
    fetchTransport.mockImplementation(async (request, init) => {
      const url = request instanceof Request ? request.url : String(request)
      if (isStale && url.endsWith("/term1/participants/assignment-preview")) {
        return Response.json({ code: "FORBIDDEN" }, { status: 403 })
      }
      if (isStale && url.endsWith("/term1/participants")) {
        return Response.json({
          participants: rosterParticipants.filter(({ applicationId }) => applicationId !== "a2"),
          isEditable: true,
        })
      }
      if (isStale && url.endsWith("/events/e1/transport")) {
        const [first, second] = listing.terms
        return Response.json({ ...listing, terms: [{ ...first!, transports: [own] }, second] })
      }
      return respond(request, init)
    })
    const user = userEvent.setup()
    await user.click(await screen.findByRole("radio", { name: "Participants" }))
    await user.click(await screen.findByRole("checkbox", { name: /Select all in filter/ }))
    await user.click(screen.getByRole("button", { name: "Assign transport" }))
    const dialog = within(await screen.findByRole("dialog"))
    isStale = true
    await user.click(dialog.getByRole("combobox", { name: "Transport" }))
    await user.click(await screen.findByRole("option", { name: /Autobus z Prahy/ }))
    expect(await dialog.findByText("You don't have access to this.")).toBeVisible()

    await user.click(dialog.getByRole("button", { name: "Try again" }))

    expect(await dialog.findByText("Selected: 2")).toBeVisible()
    expect(dialog.queryByText("You don't have access to this.")).not.toBeInTheDocument()
    await user.click(dialog.getByRole("combobox", { name: "Transport" }))
    expect(screen.queryByRole("option", { name: /Autobus z Prahy/ })).not.toBeInTheDocument()
  })

  it("offers no retry on a rejected save", async () => {
    const fetchTransport = renderList()
    const respond = fetchTransport.getMockImplementation()!
    fetchTransport.mockImplementation(async (request, init) =>
      request instanceof Request && request.method === "PUT"
        ? Response.json({ code: "FORBIDDEN" }, { status: 403 })
        : respond(request, init),
    )
    const user = userEvent.setup()
    await user.click(await screen.findByRole("radio", { name: "Participants" }))
    await user.click(await screen.findByRole("checkbox", { name: /Select all in filter/ }))
    await user.click(screen.getByRole("button", { name: "Assign transport" }))
    const dialog = within(await screen.findByRole("dialog"))
    await user.click(dialog.getByRole("combobox", { name: "Transport" }))
    await user.click(await screen.findByRole("option", { name: /Autobus z Prahy/ }))
    const submit = dialog.getByRole("button", { name: "Assign transport" })
    await waitFor(() => expect(submit).toBeEnabled())
    await user.click(submit)

    expect(await dialog.findByText("Couldn't save the transport")).toBeVisible()
    expect(dialog.queryByRole("button", { name: "Try again" })).not.toBeInTheDocument()
  })

  it("hides the failed save once another ride is chosen", async () => {
    const fetchTransport = renderList()
    const respond = fetchTransport.getMockImplementation()!
    const brno = { ...bus, id: "t3", name: "Autobus z Brna" }
    let isStale = false
    fetchTransport.mockImplementation(async (request, init) => {
      const url = request instanceof Request ? request.url : String(request)
      if (request instanceof Request && request.method === "PUT") {
        isStale = true
        return Response.json({ code: "FORBIDDEN" }, { status: 403 })
      }
      if (isStale && url.endsWith("/events/e1/transport")) {
        const [first, second] = listing.terms
        return Response.json({
          ...listing,
          terms: [{ ...first!, transports: [brno, own] }, second],
        })
      }
      return respond(request, init)
    })
    const user = userEvent.setup()
    await user.click(await screen.findByRole("radio", { name: "Participants" }))
    await user.click(await screen.findByRole("checkbox", { name: /Select all in filter/ }))
    await user.click(screen.getByRole("button", { name: "Assign transport" }))
    const dialog = within(await screen.findByRole("dialog"))
    await user.click(dialog.getByRole("combobox", { name: "Transport" }))
    await user.click(await screen.findByRole("option", { name: /Autobus z Prahy/ }))
    const submit = dialog.getByRole("button", { name: "Assign transport" })
    await waitFor(() => expect(submit).toBeEnabled())
    await user.click(submit)
    expect(await dialog.findByText("Couldn't save the transport")).toBeVisible()

    await user.click(dialog.getByRole("combobox", { name: "Transport" }))
    await user.click(await screen.findByRole("option", { name: /Autobus z Brna/ }))

    expect(dialog.queryByText("Couldn't save the transport")).not.toBeInTheDocument()
  })

  it("hides the failed save once the preview succeeds for the people left", async () => {
    const fetchTransport = renderList()
    const respond = fetchTransport.getMockImplementation()!
    const { promise: previewing, resolve: finishPreview } = Promise.withResolvers<void>()
    let isStale = false
    let isDown = false
    fetchTransport.mockImplementation(async (request, init) => {
      const url = request instanceof Request ? request.url : String(request)
      if (request instanceof Request && request.method === "PUT") {
        isStale = true
        return Response.json({ code: "FORBIDDEN" }, { status: 403 })
      }
      if (isStale && url.endsWith("/term1/participants")) {
        return Response.json({ participants: rosterParticipants.slice(0, 1), isEditable: true })
      }
      if (isDown && url.endsWith("/assignment-preview")) {
        return Response.json({ code: "INTERNAL_ERROR" }, { status: 500 })
      }
      if (isStale && url.endsWith("/assignment-preview")) await previewing
      return respond(request, init)
    })
    const user = userEvent.setup()
    await user.click(await screen.findByRole("radio", { name: "Participants" }))
    await user.click(await screen.findByRole("checkbox", { name: /Select all in filter/ }))
    await user.click(screen.getByRole("button", { name: "Assign transport" }))
    const dialog = within(await screen.findByRole("dialog"))
    await user.click(dialog.getByRole("combobox", { name: "Transport" }))
    await user.click(await screen.findByRole("option", { name: /Autobus z Prahy/ }))
    const submit = dialog.getByRole("button", { name: "Assign transport" })
    await waitFor(() => expect(submit).toBeEnabled())
    await user.click(submit)
    expect(await dialog.findByText("Couldn't save the transport")).toBeVisible()

    finishPreview()

    await waitFor(() => expect(submit).toBeEnabled())
    expect(dialog.queryByText("Couldn't save the transport")).not.toBeInTheDocument()

    // A preview that fails later must not bring it back.
    isDown = true
    act(() => {
      focusManager.setFocused(false)
      focusManager.setFocused(true)
    })

    expect(await dialog.findByRole("button", { name: "Try again" })).toBeVisible()
    expect(dialog.queryByText("Couldn't save the transport")).not.toBeInTheDocument()
    focusManager.setFocused(undefined)
  })

  it("keeps the failed save when a refresh only reorders the people it was sent for", async () => {
    const fetchTransport = renderList()
    const respond = fetchTransport.getMockImplementation()!
    let isStale = false
    let previewsAfterFailure = 0
    fetchTransport.mockImplementation(async (request, init) => {
      const url = request instanceof Request ? request.url : String(request)
      if (request instanceof Request && request.method === "PUT") {
        isStale = true
        return Response.json({ code: "INTERNAL_ERROR" }, { status: 500 })
      }
      if (isStale && url.endsWith("/term1/participants")) {
        return Response.json({ participants: rosterParticipants.toReversed(), isEditable: true })
      }
      if (isStale && url.endsWith("/assignment-preview")) previewsAfterFailure += 1
      return respond(request, init)
    })
    const user = userEvent.setup()
    await user.click(await screen.findByRole("radio", { name: "Participants" }))
    await user.click(await screen.findByRole("checkbox", { name: /Select all in filter/ }))
    await user.click(screen.getByRole("button", { name: "Assign transport" }))
    const dialog = within(await screen.findByRole("dialog"))
    await user.click(dialog.getByRole("combobox", { name: "Transport" }))
    await user.click(await screen.findByRole("option", { name: /Autobus z Prahy/ }))
    const submit = dialog.getByRole("button", { name: "Assign transport" })
    await waitFor(() => expect(submit).toBeEnabled())
    await user.click(submit)

    await waitFor(() =>
      expect(dialog.getAllByRole("listitem")[0]).toHaveTextContent(rosterParticipants.at(-1)!.name),
    )
    await waitFor(() => expect(previewsAfterFailure).toBeGreaterThan(0))
    await waitFor(() => expect(submit).toBeEnabled())
    expect(dialog.getByText("Couldn't save the transport")).toBeVisible()
  })

  it("leaves out people dropped by a refresh even once they can be assigned again", async () => {
    const fetchTransport = renderList()
    const respond = fetchTransport.getMockImplementation()!
    let isDropped = false
    let readsSinceReturn = 0
    const sent: string[][] = []
    fetchTransport.mockImplementation(async (request, init) => {
      const url = request instanceof Request ? request.url : String(request)
      if (request instanceof Request && request.method === "PUT") {
        sent.push(((await request.clone().json()) as { applicationIds: string[] }).applicationIds)
        // Two of the three are cancelled when the first write fails and confirmed again with the second.
        if (sent.length < 3) {
          isDropped = sent.length === 1
          return Response.json({ code: "INTERNAL_ERROR" }, { status: 500 })
        }
      }
      if (url.endsWith("/term1/participants") && !(request as Request).method.startsWith("PUT")) {
        if (isDropped) {
          return Response.json({ participants: rosterParticipants.slice(0, 1), isEditable: true })
        }
        if (sent.length === 2) readsSinceReturn += 1
      }
      return respond(request, init)
    })
    const user = userEvent.setup()
    await user.click(await screen.findByRole("radio", { name: "Participants" }))
    await user.click(await screen.findByRole("checkbox", { name: /Select all in filter/ }))
    await user.click(screen.getByRole("button", { name: "Assign transport" }))
    const dialog = within(await screen.findByRole("dialog"))
    await user.click(dialog.getByRole("combobox", { name: "Transport" }))
    await user.click(await screen.findByRole("option", { name: /Autobus z Prahy/ }))
    const submit = dialog.getByRole("button", { name: "Assign transport" })
    await waitFor(() => expect(submit).toBeEnabled())
    await user.click(submit)
    expect(await dialog.findByText("Selected: 1")).toBeVisible()

    await waitFor(() => expect(submit).toBeEnabled())
    await user.click(submit)
    await waitFor(() => expect(readsSinceReturn).toBeGreaterThan(0))
    await waitFor(() => expect(submit).toBeEnabled())
    await user.click(submit)

    await waitFor(() => expect(sent).toHaveLength(3))
    expect(sent.slice(1)).toEqual([["a1"], ["a1"]])
  })

  it("keeps the failed save when the preview that failed to load is tried again", async () => {
    const fetchTransport = renderList()
    const respond = fetchTransport.getMockImplementation()!
    let isDown = false
    fetchTransport.mockImplementation(async (request, init) => {
      const url = request instanceof Request ? request.url : String(request)
      if (request instanceof Request && request.method === "PUT") {
        isDown = true
        return Response.json({ code: "INTERNAL_ERROR" }, { status: 500 })
      }
      if (isDown && url.endsWith("/assignment-preview")) {
        return Response.json({ code: "INTERNAL_ERROR" }, { status: 500 })
      }
      return respond(request, init)
    })
    const user = userEvent.setup()
    await user.click(await screen.findByRole("radio", { name: "Participants" }))
    await user.click(await screen.findByRole("checkbox", { name: /Select all in filter/ }))
    await user.click(screen.getByRole("button", { name: "Assign transport" }))
    const dialog = within(await screen.findByRole("dialog"))
    await user.click(dialog.getByRole("combobox", { name: "Transport" }))
    await user.click(await screen.findByRole("option", { name: /Autobus z Prahy/ }))
    const submit = dialog.getByRole("button", { name: "Assign transport" })
    await waitFor(() => expect(submit).toBeEnabled())
    await user.click(submit)
    const retry = await dialog.findByRole("button", { name: "Try again" })

    isDown = false
    await user.click(retry)

    await waitFor(() => expect(submit).toBeEnabled())
    expect(dialog.getByText("Couldn't save the transport")).toBeVisible()
  })

  it("keeps the focus on the term select and drops the choice after a term change", async () => {
    renderList()
    const user = userEvent.setup()
    await user.click(await screen.findByRole("radio", { name: "Participants" }))
    await user.type(await screen.findByRole("searchbox"), "jana")
    const termSelect = screen.getByRole("combobox", { name: /Term/ })
    await user.click(termSelect)
    await user.click(await screen.findByRole("option", { name: /19–25 Jul 2027/ }))

    await waitFor(() => expect(termSelect).toHaveFocus())
    expect(screen.getByRole("searchbox")).toHaveValue("")
  })

  it("leaves the other term free and unhighlighted when a save finishes after the term changed", async () => {
    const fetchTransport = renderList()
    const respond = fetchTransport.getMockImplementation()!
    let isSaved = false
    const { promise: saving, resolve: finishSave } = Promise.withResolvers<void>()
    fetchTransport.mockImplementation(async (request, init) => {
      const url = request instanceof Request ? request.url : String(request)
      if (url.endsWith("/term2/participants")) {
        return Response.json({
          participants: [{ ...rosterParticipants[0]!, transportId: null }],
          isEditable: true,
        })
      }
      if (request instanceof Request && request.method === "PUT") {
        await saving
        isSaved = true
      }
      return respond(request, init)
    })
    const user = userEvent.setup()
    await user.click(await screen.findByRole("radio", { name: "Participants" }))
    await user.click(await screen.findByRole("combobox", { name: "Transport for Jana Nováková" }))
    await user.click(await screen.findByRole("option", { name: /Autobus z Prahy/ }))
    await user.click(screen.getByRole("combobox", { name: /Term/ }))
    await user.click(await screen.findByRole("option", { name: /19–25 Jul 2027/ }))

    const choice = await screen.findByRole("combobox", { name: "Transport for Jana Nováková" })
    expect(choice).toBeEnabled()
    finishSave()
    await waitFor(() => expect(isSaved).toBe(true))
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(choice.closest("tr")).not.toHaveAttribute("data-state")
  })

  it("closes the dialog with a notice when a refresh leaves nobody selected", async () => {
    const fetchTransport = renderList()
    const respond = fetchTransport.getMockImplementation()!
    const info = vi.spyOn(notify, "info")
    let isStale = false
    fetchTransport.mockImplementation(async (request, init) => {
      const url = request instanceof Request ? request.url : String(request)
      if (isStale && url.endsWith("/term1/participants/assignment-preview")) {
        return Response.json({ code: "FORBIDDEN" }, { status: 403 })
      }
      if (isStale && url.endsWith("/term1/participants")) {
        return Response.json({ participants: [], isEditable: true })
      }
      return respond(request, init)
    })
    const user = userEvent.setup()
    await user.click(await screen.findByRole("radio", { name: "Participants" }))
    await user.click(await screen.findByRole("checkbox", { name: /Select all in filter/ }))
    await user.click(screen.getByRole("button", { name: "Assign transport" }))
    const dialog = within(await screen.findByRole("dialog"))
    isStale = true
    await user.click(dialog.getByRole("combobox", { name: "Transport" }))
    await user.click(await screen.findByRole("option", { name: /Autobus z Prahy/ }))
    await user.click(await dialog.findByRole("button", { name: "Try again" }))

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    expect(info).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(screen.getByRole("searchbox")).toHaveFocus())

    // Switching the language neither repeats the notice nor moves the focus.
    onTestFinished(async () => {
      await act(() => i18n.changeLanguage("en"))
    })
    screen.getByRole("searchbox").blur()
    await act(() => i18n.changeLanguage("cs"))
    await new Promise((resolve) => requestAnimationFrame(resolve))
    expect(info).toHaveBeenCalledTimes(1)
    expect(screen.getByRole("searchbox")).not.toHaveFocus()

    // The people come back with the next refresh: nobody may be ticked on their own.
    isStale = false
    window.dispatchEvent(new Event("visibilitychange"))
    expect(await screen.findByText("Petr Dvořák")).toBeVisible()
    for (const box of screen.getAllByRole("checkbox")) expect(box).not.toBeChecked()
  })

  it("keeps a term locked while its save runs and highlights it, although another term saves too", async () => {
    const fetchTransport = renderList()
    const respond = fetchTransport.getMockImplementation()!
    const { promise: saving, resolve: finishSave } = Promise.withResolvers<void>()
    const { promise: unanswered } = Promise.withResolvers<void>()
    fetchTransport.mockImplementation(async (request, init) => {
      const url = request instanceof Request ? request.url : String(request)
      if (url.endsWith("/term2/participants") && request instanceof Request) {
        if (request.method === "PUT") await unanswered
        return Response.json({
          participants: [{ ...rosterParticipants[0]!, transportId: null }],
          isEditable: true,
        })
      }
      if (request instanceof Request && request.method === "PUT") await saving
      return respond(request, init)
    })
    const user = userEvent.setup()
    const pickBus = async () => {
      await user.click(await screen.findByRole("combobox", { name: "Transport for Jana Nováková" }))
      await user.click(await screen.findByRole("option", { name: /Autobus z Prahy/ }))
    }
    const openTerm = async (name: RegExp) => {
      await user.click(screen.getByRole("combobox", { name: /Term/ }))
      await user.click(await screen.findByRole("option", { name }))
    }
    await user.click(await screen.findByRole("radio", { name: "Participants" }))
    await pickBus()
    await openTerm(/19–25 Jul 2027/)
    await pickBus()
    await openTerm(/12–18 Jul 2027/)

    expect(
      await screen.findByRole("combobox", { name: "Transport for Jana Nováková" }),
    ).toBeDisabled()
    finishSave()
    await waitFor(() =>
      expect(screen.getByRole("combobox", { name: "Transport for Jana Nováková" })).toBeEnabled(),
    )
    expect(
      screen.getByRole("combobox", { name: "Transport for Jana Nováková" }).closest("tr"),
    ).toHaveAttribute("data-state")
  })
})
