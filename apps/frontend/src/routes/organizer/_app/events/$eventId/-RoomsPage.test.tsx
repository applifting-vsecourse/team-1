import { useState } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router"
import { act, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { PAGE_SIZE } from "@/hooks/usePagination"
import { roomCapacityIncreaseKey } from "@/lib/room-capacity-increase"

import type { IndividualRequest } from "@/features/events/api/individual-requests"
import type { AssignmentParticipant, RoomAssignments } from "@/features/events/api/room-assignments"
import type { TermRooms } from "@/features/events/api/rooms"
import type { AccommodationTerm } from "@/features/events/lib/accommodation-term"
import { roomsSearchSchema, type RoomsView } from "@/features/events/lib/rooms-search"

import { RoomsPage } from "./-RoomsPage"

// CI runners take over 5 s for these accommodation renders.
vi.setConfig({ testTimeout: 20_000 })

// Radix's radio group measures things jsdom doesn't have.
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe = vi.fn()
    unobserve = vi.fn()
    disconnect = vi.fn()
  },
)

// Radix's select uses pointer APIs jsdom doesn't have.
Element.prototype.hasPointerCapture = () => false
const scroll = vi.fn<Element["scrollIntoView"]>()
Element.prototype.scrollIntoView = scroll

const { get, post, patch, success } = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
  success: vi.fn(),
}))
vi.mock("@/lib/api-client", () => ({
  api: { get, post, patch },
  apiErrorCode: () => undefined,
}))
vi.mock("@/lib/notify", () => ({ notify: { success } }))

const terms: AccommodationTerm[] = [
  {
    id: "t1",
    name: "Week 1",
    startsOn: "2027-07-12",
    endsOn: "2027-07-18",
    roomCount: 2,
    roomMode: "GENDERED",
    byGender: { FEMALE: { free: 0 }, MALE: { free: 2 } },
  },
  {
    id: "t3",
    name: "Week 3",
    startsOn: "2027-07-26",
    endsOn: "2027-08-01",
    roomCount: 2,
    roomMode: "GENDERED",
    byGender: { FEMALE: { free: 0 }, MALE: { free: 2 } },
  },
  {
    id: "t2",
    name: "Week 2",
    startsOn: "2027-07-19",
    endsOn: "2027-07-25",
    roomCount: 1,
    roomMode: "SHARED",
    byGender: null,
  },
]
const termRooms = (termId: string, rooms: TermRooms["rooms"], roomMode: TermRooms["roomMode"]) => ({
  eventId: "e1",
  eventName: "Summer camp",
  organizationName: "Camp",
  organizationContactEmail: null,
  termId,
  termName: termId,
  startsOn: "2027-07-12",
  endsOn: "2027-07-18",
  roomMode,
  roomsPublished: false,
  rooms,
  capacity: {
    FEMALE: rooms.filter((room) => room.gender === "FEMALE").reduce((n, r) => n + r.beds, 0),
    MALE: rooms.filter((room) => room.gender === "MALE").reduce((n, r) => n + r.beds, 0),
    total: rooms.reduce((n, r) => n + r.beds, 0),
  },
})
const byTerm: Record<string, TermRooms> = {
  t1: termRooms(
    "t1",
    [
      {
        id: "r1",
        name: "Gendered room",
        gender: "FEMALE",
        capacity: 5000,
        extraBeds: 2,
        beds: 5002,
      },
      { id: "r2", name: "Men's room", gender: "MALE", capacity: 4, extraBeds: 0, beds: 4 },
    ],
    "GENDERED",
  ),
  t2: termRooms(
    "t2",
    [{ id: "s1", name: "Shared room", gender: null, capacity: 60, extraBeds: 0, beds: 60 }],
    "SHARED",
  ),
}

const requestsByTerm: Record<string, IndividualRequest[]> = {
  t1: [
    {
      applicationTermId: "at1",
      applicationId: "a1",
      firstName: "Barbora",
      lastName: "Šimková",
      status: "CONFIRMED",
      request: "Prosím o pokoj v přízemí.",
    },
    {
      applicationTermId: "at2",
      applicationId: "a2",
      firstName: "Filip",
      lastName: "Horák",
      status: "WAITLISTED",
      request: null,
    },
  ],
  t2: [],
}

const barbora: AssignmentParticipant = {
  applicationTermId: "at1",
  applicationId: "a1",
  firstName: "Barbora",
  lastName: "Šimková",
  birthYear: 2011,
  gender: "FEMALE",
  individualAccommodation: true,
  accommodationRequest: null,
  status: "CONFIRMED",
  wishes: [],
}

const gardenRoom = {
  id: "r1",
  name: "Garden room",
  gender: "FEMALE" as const,
  capacity: 4,
  extraBeds: 0,
  beds: 4,
}

function renderRooms(
  termId: string | undefined,
  view: RoomsView = "assignment",
  options: {
    failRooms?: boolean
    failRequests?: boolean
    withWish?: boolean
    termRooms?: TermRooms
    assignments?: Partial<Pick<RoomAssignments, "rooms" | "unassigned">>
    requests?: IndividualRequest[]
  } = {},
) {
  const onSelectTerm = vi.fn()
  const onSelectView = vi.fn()
  get.mockImplementation((path: string) => ({
    json: () => {
      if (path.endsWith("/rooms/nightly-occupancy")) {
        return Promise.resolve({
          beds: 5,
          nights: [{ startsOn: "2027-07-26", endsOn: "2027-07-27", occupied: 2 }],
          rooms: [
            {
              id: "night-room",
              name: "Night room",
              gender: null,
              beds: 5,
              nights: [
                {
                  startsOn: "2027-07-26",
                  occupied: 2,
                  changes: [
                    { id: "a1", firstName: "Eva", lastName: "Horáková", kind: "arrival" },
                    { id: "a2", firstName: "Petr", lastName: "Malý", kind: "departure" },
                  ],
                },
              ],
            },
          ],
        })
      }
      const requestsTerm = /terms\/([^/]+)\/individual-requests/.exec(path)?.[1]
      if (requestsTerm) {
        return options.failRequests
          ? Promise.reject(new Error("requests down"))
          : Promise.resolve({ requests: options.requests ?? requestsByTerm[requestsTerm] ?? [] })
      }
      if (options.failRooms && path.includes("/rooms")) {
        return Promise.reject(new Error("rooms down"))
      }
      const roomTermId = /terms\/([^/]+)\/rooms/.exec(path)?.[1] ?? ""
      const roomTerm =
        options.termRooms?.termId === roomTermId ? options.termRooms : byTerm[roomTermId]
      const assignmentTermId = /terms\/([^/]+)\/room-assignments/.exec(path)?.[1] ?? ""
      const assignmentTerm =
        options.termRooms?.termId === assignmentTermId
          ? options.termRooms
          : byTerm[assignmentTermId]
      return Promise.resolve(
        assignmentTerm
          ? {
              eventId: "e1",
              termId: assignmentTerm.termId,
              rooms: assignmentTerm.rooms.map((room) => ({ ...room, participants: [] })),
              unassigned: options.withWish
                ? [
                    {
                      applicationTermId: "p1",
                      applicationId: "a1",
                      firstName: "Jana",
                      lastName: "Nováková",
                      birthYear: 2011,
                      gender: "FEMALE",
                      individualAccommodation: false,
                      accommodationRequest: null,
                      status: "CONFIRMED",
                      alsoInTerms: [],
                      wishes: [{ name: "Tereza Malá", status: "impossible", roomName: null }],
                    },
                  ]
                : [],
              ...options.assignments,
              warnings: [],
              summary: { violations: 0, acknowledged: 0, confirmedWithoutBed: 0 },
            }
          : roomTerm,
      )
    },
  }))
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const root = createRootRoute({
    validateSearch: (search: Record<string, unknown>) => search,
    component: function TestRoomsPage() {
      const [selectedTerm, selectTerm] = useState(termId)
      const [selectedView, selectView] = useState(view)
      return (
        <QueryClientProvider client={client}>
          <RoomsPage
            eventId="e1"
            termId={selectedTerm}
            view={selectedView}
            terms={terms}
            onSelectTerm={(next) => {
              onSelectTerm(next)
              selectTerm(next)
            }}
            onSelectView={(...args) => {
              onSelectView(...args)
              const [nextView, nextTerm] = args
              selectView(nextView)
              if (nextTerm !== undefined) selectTerm(nextTerm)
            }}
          />
        </QueryClientProvider>
      )
    },
  })
  const termsRoute = createRoute({
    getParentRoute: () => root,
    path: "/organizer/events/$eventId/terms",
  })
  const applicationRoute = createRoute({
    getParentRoute: () => root,
    path: "/organizer/events/$eventId/applications/$applicationId",
  })
  const router = createRouter({
    routeTree: root.addChildren([termsRoute, applicationRoute]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  })
  render(<RouterProvider router={router} />)
  return { client, onSelectTerm, onSelectView, user: userEvent.setup() }
}

describe("accommodation by term", () => {
  beforeEach(() => {
    get.mockReset()
    post.mockReset()
    patch.mockReset()
    success.mockReset()
  })

  it("selects only empty rooms across pages and confirms their combined capacity", async () => {
    const roomList = Array.from({ length: PAGE_SIZE + 2 }, (_, index) => ({
      ...gardenRoom,
      id: `bulk-${index + 1}`,
      name: `Bulk ${index + 1}`,
      ...(index === PAGE_SIZE ? { isLocked: true, gender: "MALE" as const } : {}),
    }))
    const { user } = renderRooms("t1", "overview", {
      termRooms: termRooms("t1", roomList, "GENDERED"),
      assignments: {
        rooms: roomList.map((room, index) => ({
          ...room,
          participants: index === 0 ? [barbora] : [],
        })),
      },
    })
    const roomCheckbox = (n: number) =>
      screen.getByRole("checkbox", { name: `Select room Bulk ${n}` })
    expect(await screen.findByRole("checkbox", { name: "Select room Bulk 1" })).toBeDisabled()
    await user.click(roomCheckbox(2))
    await user.click(screen.getByRole("button", { name: "Page 2" }))
    await user.click(roomCheckbox(PAGE_SIZE + 1))
    expect(screen.getByText("Selected: 2 · 1 on another page")).toBeVisible()
    await user.click(screen.getByRole("button", { name: "Select all empty rooms (21)" }))
    expect(screen.getByText("Selected: 21 · all empty rooms in the term")).toBeVisible()
    await user.click(screen.getByRole("button", { name: "Delete selected (21)" }))
    const dialog = within(screen.getByRole("dialog", { name: "Delete 21 empty rooms" }))
    expect(dialog.getByText("84", { exact: true })).toBeVisible()
    await user.click(dialog.getByRole("button", { name: "Room and bed breakdown" }))
    const breakdown = await screen.findByRole("tooltip", { hidden: true })
    expect(breakdown).toHaveTextContent("Women's: 20 rooms · 80 beds")
    expect(breakdown).toHaveTextContent("Men's: 1 room · 4 beds")
    expect(
      dialog.getByText(/confirming will also delete these locked rooms: Bulk 21/i),
    ).toBeVisible()
    await user.click(dialog.getByRole("button", { name: "Keep rooms" }))
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    expect(screen.getByText("Selected: 21 · all empty rooms in the term")).toBeVisible()
    expect(screen.getByRole("button", { name: "Select all empty rooms (21)" })).toBeVisible()
    expect(post).not.toHaveBeenCalled()

    post.mockReturnValueOnce({
      json: () =>
        Promise.resolve({
          deletedCount: 20,
          deletedBeds: 80,
          skipped: [{ id: "bulk-22", name: "Bulk 22", reason: "OCCUPIED" }],
        }),
    })
    await user.click(screen.getByRole("button", { name: "Delete selected (21)" }))
    await user.click(screen.getByRole("button", { name: "Delete 21 rooms" }))
    expect(post).toHaveBeenCalledWith("organizer/events/e1/terms/t1/rooms/bulk-delete", {
      json: {
        roomIds: roomList.slice(1).map((room) => room.id),
        confirmedLockedRoomIds: ["bulk-21"],
      },
    })
    expect(
      await screen.findByText(/Deleted 20 rooms \(80 beds\). Room Bulk 22 was kept./),
    ).toBeVisible()
    expect(screen.queryByRole("button", { name: "Delete selected (21)" })).not.toBeInTheDocument()
    await user.click(roomCheckbox(PAGE_SIZE + 1))
    await user.click(screen.getByRole("combobox", { name: "Term" }))
    await user.click(await screen.findByRole("option", { name: /Week 2/ }))
    expect(await screen.findByRole("checkbox", { name: "Select room Bulk 2" })).not.toBeChecked()
    expect(screen.queryByRole("button", { name: "Delete selected (1)" })).not.toBeInTheDocument()
    expect(screen.queryByText(/Room Bulk 22 was kept/)).not.toBeInTheDocument()
  })

  it("hides the term-wide selection action when only a team member occupies the room", async () => {
    renderRooms("t1", "overview", {
      termRooms: termRooms("t1", [gardenRoom], "GENDERED"),
      assignments: {
        rooms: [
          {
            ...gardenRoom,
            participants: [],
            team: [
              {
                teamMemberTermId: "team-stay",
                teamMemberId: "member",
                name: "Jana",
                function: "Medic",
                gender: "FEMALE",
              },
            ],
          },
        ],
      },
    })

    expect(await screen.findByRole("checkbox", { name: "Select room Garden room" })).toBeDisabled()
    expect(screen.getByRole("checkbox", { name: "Select empty rooms on this page" })).toBeDisabled()
    expect(screen.getByText("Has assigned occupants and can’t be deleted.")).toBeInTheDocument()
    expect(
      screen.queryByRole("checkbox", { name: /Select all empty rooms/ }),
    ).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /Select all empty rooms/ })).not.toBeInTheDocument()
  })

  it("shows only the rooms of the selected term, with the gender with the room name", async () => {
    renderRooms("t1")
    const table = await screen.findByRole("table")
    expect(within(table).getByText(/^Gendered room/)).toBeInTheDocument()
    expect(within(table).queryByText(/Shared room/)).not.toBeInTheDocument()
    expect(get).toHaveBeenCalledWith("organizer/events/e1/terms/t1/rooms")
    expect(within(table).getByText("Gendered room")).toBeInTheDocument()
    const icon = within(table).getByRole("button", { name: "Women's" })
    expect(within(icon).getByRole("img", { name: "Women's" })).toHaveAttribute(
      "stroke",
      "currentColor",
    )
    expect(within(table).getByText("5000 beds + 2 extra beds")).toBeInTheDocument()
  })

  it("switches between Assignment and Rooms with a switcher above the term (#542, F6)", async () => {
    const { user, onSelectView } = renderRooms("t1")
    await screen.findByRole("table")
    const views = screen.getByRole("radiogroup", { name: "Accommodation view" })
    const assignment = within(views).getByRole("radio", { name: "Assignment" })
    const rooms = within(views).getByRole("radio", { name: "Rooms" })
    expect(assignment).toBeChecked()
    const term = screen.getByRole("combobox", { name: "Term" })
    expect(views.compareDocumentPosition(term) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    await user.tab()
    expect(assignment).toHaveFocus()
    await user.keyboard("{ArrowRight}")
    await waitFor(() => expect(rooms).toHaveFocus())
    await user.keyboard(" ")
    expect(onSelectView).toHaveBeenCalledWith("overview")
  })

  it("keeps the accommodation views in order and opens the selected view (#937)", async () => {
    const { user, onSelectView } = renderRooms("t1")
    await screen.findByRole("table")
    const views = () => screen.getByRole("radiogroup", { name: "Accommodation view" })
    expect(
      within(views())
        .getAllByRole("radio")
        .map((radio) => radio.textContent),
    ).toEqual([
      "Assignment",
      "Rooms",
      "Roommate wishes",
      "Individual requests",
      "Nightly occupancy",
    ])
    await user.click(within(views()).getByRole("radio", { name: /^Roommate wishes/ }))
    expect(onSelectView).toHaveBeenCalledWith("wishes")
    await user.click(within(views()).getByRole("radio", { name: "Individual requests" }))
    expect(onSelectView).toHaveBeenCalledWith("requests")
    await user.click(within(views()).getByRole("radio", { name: "Nightly occupancy" }))
    expect(onSelectView).toHaveBeenCalledWith("nightly")
  })

  it("keeps the existing page when switching back from Nightly occupancy with the default term", async () => {
    vi.useFakeTimers({ toFake: ["Date"] })
    vi.setSystemTime(new Date("2027-07-12T10:00:00Z"))
    try {
      const { user, onSelectView } = renderRooms(undefined)
      await screen.findByRole("table")
      await user.click(screen.getByRole("radio", { name: "Nightly occupancy" }))
      const [table, printed] = await screen.findAllByRole("table", { name: "Nightly occupancy" })
      for (const view of [table, printed]) {
        expect(within(view!).getByRole("row", { name: /Occupied beds/ })).toHaveTextContent("2 / 5")
      }
      expect(screen.getByRole("combobox", { name: "Term" })).toHaveTextContent("Week 1")

      await user.click(screen.getByRole("radio", { name: "Assignment" }))
      expect(onSelectView).toHaveBeenLastCalledWith("assignment")
    } finally {
      vi.useRealTimers()
    }
  })

  it("falls back from a finished term and keeps the term ending today selectable in Prague", async () => {
    vi.useFakeTimers({ toFake: ["Date"] })
    vi.setSystemTime(new Date("2027-07-24T22:00:00Z"))
    try {
      const { user, onSelectView } = renderRooms("t1", "nightly")
      expect(await screen.findAllByRole("table", { name: "Nightly occupancy" })).toHaveLength(2)
      expect(get).toHaveBeenCalledWith("organizer/events/e1/terms/t3/rooms/nightly-occupancy")
      expect(get).not.toHaveBeenCalledWith("organizer/events/e1/terms/t1/rooms/nightly-occupancy")
      const term = screen.getByRole("combobox", { name: "Term" })
      expect(term).toHaveTextContent("Week 3")
      await user.click(term)
      expect(await screen.findByRole("option", { name: /Week 2/ })).toBeVisible()
      expect(screen.queryByRole("option", { name: /Week 1/ })).not.toBeInTheDocument()
      await user.keyboard("{Escape}")
      await user.click(screen.getByRole("radio", { name: "Rooms" }))
      expect(onSelectView).toHaveBeenLastCalledWith("overview", "t3")
    } finally {
      vi.useRealTimers()
    }
  })

  it("shows abbreviated stay changes in the room and night with accessible full names (#974)", async () => {
    renderRooms("t3", "nightly")
    const [table, printed] = await screen.findAllByRole("table", { name: "Nightly occupancy" })
    const room = within(table!).getByRole("row", { name: /Night room/ })
    expect(within(room).getByText("Eva H.")).toBeVisible()
    expect(within(room).getByText("Late arrival: Eva Horáková")).toBeInTheDocument()
    expect(within(room).getByText("Petr M.")).toBeVisible()
    expect(within(room).getByText("Early departure: Petr Malý")).toBeInTheDocument()
    const card = within(screen.getByRole("region", { name: "Night room" }))
    expect(card.getByText("Eva Horáková")).toBeVisible()
    expect(card.getByText("Petr Malý")).toBeVisible()
    expect(card.getByText("Late arrival: Eva Horáková")).toHaveClass("sr-only")
    expect(card.getByText("Early departure: Petr Malý")).toHaveClass("sr-only")
    expect(card.queryByText(/^(late arrival|early departure)$/i)).not.toBeInTheDocument()
    expect(screen.getByText("Late arrival: first night in the room")).toBeVisible()
    expect(screen.getByText("Early departure: first vacant night")).toBeVisible()
    const printReport = within(printed!)
    expect(printReport.getByRole("row", { name: /Occupied beds/ })).toHaveTextContent("2 / 5")
    expect(printReport.getByText("Eva H.")).toBeInTheDocument()
    expect(printReport.getByText("Early departure: Petr Malý")).toBeInTheDocument()
  })

  it("clears the printable report when Prague midnight ends the last term", async () => {
    vi.useFakeTimers({ toFake: ["Date"] })
    vi.setSystemTime(new Date("2027-08-01T21:59:59Z"))
    try {
      renderRooms("t3", "nightly")
      expect(await screen.findAllByRole("table", { name: "Nightly occupancy" })).toHaveLength(2)
      expect(document.querySelector("[data-print-area]")).toBeInTheDocument()
      vi.setSystemTime(new Date("2027-08-01T22:00:00Z"))
      act(() => {
        window.dispatchEvent(new Event("beforeprint"))
      })
      expect(
        await screen.findByRole("heading", { name: "No ongoing or upcoming term" }),
      ).toBeVisible()
      expect(screen.getByRole("radio", { name: "Nightly occupancy" })).toBeChecked()
      expect(screen.queryByRole("combobox", { name: "Term" })).not.toBeInTheDocument()
      expect(screen.queryByRole("button", { name: "Print" })).not.toBeInTheDocument()
      expect(document.querySelector("[data-print-area]")).not.toBeInTheDocument()
    } finally {
      vi.useRealTimers()
    }
  })

  it("previews individual accommodation requests and can reveal the full text (#1104)", async () => {
    const { user } = renderRooms("t1", "requests")
    expect(
      await screen.findByRole("heading", { name: "Individual accommodation requests", level: 3 }),
    ).toBeInTheDocument()
    expect(get).toHaveBeenCalledWith("organizer/events/e1/terms/t1/individual-requests")
    expect(screen.getByRole("radio", { name: "Individual requests" })).toBeChecked()
    const name = screen.getByRole("button", {
      name: "Expand or collapse request · Barbora Šimková",
    })
    const note = screen.getByText("Prosím o pokoj v přízemí.")
    expect(name).toHaveAttribute("aria-expanded", "false")
    expect(note).toHaveAttribute("data-state", "closed")
    await user.click(name)
    expect(name).toHaveAttribute("aria-expanded", "true")
    expect(note).toHaveAttribute("data-state", "open")
    // Line breaks the participant typed stay visible.
    expect(note).toHaveClass("whitespace-pre-wrap")
    await user.click(name)
    expect(note).toHaveAttribute("data-state", "closed")
    expect(screen.getByText("Filip Horák")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Barbora Šimková" })).toHaveAttribute(
      "href",
      expect.stringContaining("/organizer/events/e1/applications/a1?from=rooms"),
    )
    const requestsTable = screen.getByRole("table", { name: "Individual accommodation requests" })
    expect(screen.getAllByRole("table")).toEqual([requestsTable])
    expect(within(requestsTable).getByRole("columnheader", { name: "Participant" })).toBeVisible()
    expect(within(requestsTable).getByRole("columnheader", { name: "Room" })).toBeVisible()
    expect(screen.queryByRole("button", { name: "Print" })).not.toBeInTheDocument()
  })

  it("shows roommates and highlights the participant on their room page until the next click", async () => {
    const rooms = Array.from({ length: PAGE_SIZE + 1 }, (_, index) => ({
      capacity: 4,
      extraBeds: 0,
      beds: 4,
      id: `test-room-${index + 1}`,
      name: `Test room ${index + 1}`,
      gender: "FEMALE" as const,
    }))
    const participant = {
      applicationTermId: "at1",
      applicationId: "a1",
      firstName: "Barbora",
      lastName: "Šimková",
      birthYear: 2011,
      gender: "FEMALE" as const,
      individualAccommodation: true,
      accommodationRequest: null,
      status: "CONFIRMED" as const,
      alsoInTerms: [],
      wishes: [],
    }
    const { user, onSelectView } = renderRooms("t1", "requests", {
      termRooms: termRooms("t1", rooms, "GENDERED"),
      assignments: {
        rooms: rooms.map((room, index) => ({
          ...room,
          participants:
            index === PAGE_SIZE
              ? [participant, { ...participant, applicationTermId: "at3", firstName: "Jana" }]
              : [],
        })),
        unassigned: [],
      },
    })
    expect(await screen.findByText("Waitlisted")).toBeInTheDocument()
    expect(screen.getAllByRole("button", { name: "Show in rooms: Barbora Šimková" })).toHaveLength(
      1,
    )
    const roomTrigger = screen.getAllByRole("button", { name: `Test room ${PAGE_SIZE + 1}` })[0]
    if (!roomTrigger) throw new Error("Missing room tooltip trigger")
    await user.hover(roomTrigger)
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Jana Šimková")
    expect(screen.getByRole("tooltip")).not.toHaveTextContent("Barbora")
    scroll.mockClear()
    await user.click(screen.getByRole("button", { name: "Show in rooms: Barbora Šimková" }))
    expect(onSelectView).toHaveBeenLastCalledWith("overview", "t1", 1)
    const row = (await screen.findByRole("link", { name: "Barbora Šimková" })).closest("li")
    expect(row).toHaveAttribute("data-participant-highlighted", "true")
    expect(row).toHaveFocus()
    expect(scroll).toHaveBeenLastCalledWith({ block: "center", behavior: "smooth" })
    expect(scroll.mock.contexts.at(-1)).toBe(row)
    await user.click(screen.getByRole("radio", { name: "Rooms" }))
    expect(row).not.toHaveAttribute("data-participant-highlighted")
  })

  it("highlights a confirmed participant without a room and clears the highlight when leaving Rooms", async () => {
    const { user } = renderRooms("t1", "requests", {
      assignments: {
        rooms: [],
        unassigned: [
          {
            applicationTermId: "at1",
            applicationId: "a1",
            firstName: "Barbora",
            lastName: "Šimková",
            birthYear: 2011,
            gender: "FEMALE",
            individualAccommodation: true,
            accommodationRequest: null,
            status: "CONFIRMED",
            alsoInTerms: [],
            wishes: [],
          },
        ],
      },
    })
    expect(await screen.findByText("No room")).toBeInTheDocument()
    scroll.mockClear()
    const originalMatchMedia = Object.getOwnPropertyDescriptor(window, "matchMedia")
    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      value: (query: string) => ({ matches: query === "(prefers-reduced-motion: reduce)" }),
    })
    try {
      await user.click(screen.getByRole("button", { name: "Show in rooms: Barbora Šimková" }))
      const row = (await screen.findByText("Barbora Šimková")).closest("li")
      expect(row).toHaveAttribute("data-participant-highlighted", "true")
      expect(scroll).toHaveBeenLastCalledWith({ block: "center", behavior: "instant" })
      expect(scroll.mock.contexts.at(-1)).toBe(row)
    } finally {
      if (originalMatchMedia) Object.defineProperty(window, "matchMedia", originalMatchMedia)
      else Reflect.deleteProperty(window, "matchMedia")
    }
    await user.click(screen.getByRole("radio", { name: "Individual requests" }))
    await user.click(screen.getByRole("radio", { name: "Rooms" }))
    expect((await screen.findByText("Barbora Šimková")).closest("li")).not.toHaveAttribute(
      "data-participant-highlighted",
    )
  })

  it("shows the requests and the term switcher even when the rooms of the term fail to load (#514)", async () => {
    renderRooms("t1", "requests", { failRooms: true })
    expect(await screen.findByText("Prosím o pokoj v přízemí.")).toBeInTheDocument()
    expect(screen.getByRole("combobox", { name: "Term" })).toBeInTheDocument()
  })

  it("names the individual requests, not the rooms, when the requests fail to load (#514)", async () => {
    const { user } = renderRooms("t1", "requests", { failRequests: true })
    expect(await screen.findByText("Could not load individual requests")).toBeInTheDocument()
    expect(screen.queryByText("Could not load rooms")).not.toBeInTheDocument()
    const calls = () =>
      get.mock.calls.filter(([path]) => String(path).endsWith("/individual-requests")).length
    const before = calls()
    await user.click(screen.getByRole("button", { name: "Try again" }))
    await waitFor(() => expect(calls()).toBeGreaterThan(before))
  })

  it("says that nobody asked for individual accommodation in a term without requests (#514)", async () => {
    renderRooms("t2", "requests")
    expect(
      await screen.findByText(
        "Nobody has asked for individual accommodation in the selected term.",
      ),
    ).toBeInTheDocument()
    expect(screen.queryByRole("link", { name: /application detail/ })).not.toBeInTheDocument()
  })

  it("shows the rooms view of the selected term instead of the assignment", async () => {
    renderRooms("t1", "overview")
    expect(
      await screen.findByRole("heading", { name: "Gendered room", level: 3 }),
    ).toBeInTheDocument()
    expect(screen.queryByRole("table")).not.toBeInTheDocument()
    expect(screen.getByRole("radio", { name: "Rooms" })).toBeChecked()
    expect(screen.getByRole("combobox", { name: "Term" })).toBeInTheDocument()
    expect(get).toHaveBeenCalledWith("organizer/events/e1/terms/t1/room-assignments")
  })

  it.each(["term", "view", "view round trip", "standalone wishes"] as const)(
    "drops the old response and prevents another proposal while switching %s",
    async (destination) => {
      const oldDraft = {
        placements: [{ applicationTermId: "p1", roomId: "r1" }],
        unplaced: [],
        wishes: [],
      }
      const firstProposal = Promise.withResolvers<typeof oldDraft>()
      post.mockImplementationOnce(() => ({ json: () => firstProposal.promise }))
      const initialTermId = destination === "term" ? "t1" : "t2"
      const { user } = renderRooms(initialTermId, "assignment", { withWish: true })
      const launch = () => screen.getByRole("button", { name: "Propose distribution" })
      await user.click(await screen.findByRole("button", { name: "Propose distribution" }))
      await waitFor(() => expect(post).toHaveBeenCalledTimes(1))

      const selectTerm = async (option: string) => {
        await user.click(screen.getByRole("combobox", { name: "Term" }))
        await user.click(screen.getByRole("option", { name: new RegExp(option) }))
      }
      if (destination === "term") {
        await selectTerm("Week 2")
        await screen.findByRole("cell", { name: "Shared room" })
        expect(screen.queryByText("Creating a proposal")).not.toBeInTheDocument()
        expect(launch()).toHaveAttribute("aria-busy", "false")
      } else {
        if (destination === "standalone wishes") {
          await user.click(screen.getByRole("radio", { name: /^Roommate wishes/ }))
          expect(screen.queryByRole("button", { name: "Propose distribution" })).toBeNull()
        }
        await user.click(screen.getByRole("radio", { name: "Rooms" }))
      }

      await waitFor(() => expect(launch()).toBeDisabled())
      await user.click(launch())
      expect(post).toHaveBeenCalledTimes(1)
      if (destination === "term") {
        await selectTerm("Week 1")
        await waitFor(() => expect(launch()).toBeDisabled())
        expect(screen.getByText("Creating a proposal")).toBeVisible()
      }
      if (destination === "view round trip") {
        await user.click(screen.getByRole("radio", { name: "Assignment" }))
        expect(launch()).toBeDisabled()
      }
      await act(async () => {
        firstProposal.resolve(oldDraft)
        await firstProposal.promise
      })
      await waitFor(() => expect(launch()).toBeEnabled())
      expect(screen.queryByRole("heading", { name: "Proposed distribution" })).toBeNull()

      post.mockImplementationOnce(() => ({ json: () => Promise.resolve(oldDraft) }))
      await user.click(launch())
      expect(await screen.findByRole("heading", { name: "Proposed distribution" })).toHaveFocus()
    },
  )

  it("shows a new proposal created after inspecting a participant's room", async () => {
    const { user } = renderRooms("t1", "requests", { withWish: true })
    await user.click(await screen.findByRole("button", { name: "Show in rooms: Barbora Šimková" }))
    post.mockImplementationOnce(() => ({
      json: () =>
        Promise.resolve({
          placements: [{ applicationTermId: "p1", roomId: "r1" }],
          unplaced: [],
          wishes: [],
        }),
    }))
    await user.click(await screen.findByRole("button", { name: "Propose distribution" }))
    expect(await screen.findByRole("heading", { name: "Proposed distribution" })).toHaveFocus()
  })

  it("shows the assigned room and highlights a participant who is awaiting evaluation", async () => {
    const { user } = renderRooms("t1", "requests", {
      termRooms: termRooms("t1", [gardenRoom], "GENDERED"),
      assignments: {
        rooms: [{ ...gardenRoom, participants: [{ ...barbora, status: "TO_EVALUATE" }] }],
      },
      requests: [{ ...requestsByTerm.t1![0]!, status: "TO_EVALUATE" }],
    })
    expect(
      await screen.findByText(gardenRoom.name, { selector: "button[aria-haspopup]" }),
    ).toBeVisible()
    await user.click(screen.getByRole("button", { name: "Show in rooms: Barbora Šimková" }))
    const name = await screen.findByText("Barbora Šimková", {
      selector: "[data-participant-highlighted] a",
    })
    const row = name.closest("li")
    expect(row).toHaveTextContent("Awaiting evaluation")
    expect(row).toHaveFocus()
    expect(scroll).toHaveBeenLastCalledWith({ block: "center", behavior: "smooth" })
    expect(scroll.mock.contexts.at(-1)).toBe(row)
  })

  it("makes the saved rooms read-only until the organizer returns to the proposal", async () => {
    const { user } = renderRooms("t1", "assignment", {
      withWish: true,
      termRooms: termRooms("t1", [gardenRoom], "GENDERED"),
      assignments: { rooms: [{ ...gardenRoom, participants: [barbora] }] },
    })
    post.mockImplementationOnce(() => ({
      json: () =>
        Promise.resolve({
          placements: [{ applicationTermId: "p1", roomId: "r1" }],
          unplaced: [],
          wishes: [],
        }),
    }))
    await user.click(await screen.findByRole("button", { name: "Propose distribution" }))
    const repeatDialog = await screen.findByRole("dialog", { name: "Propose distribution?" })
    await user.click(within(repeatDialog).getByRole("button", { name: "Propose distribution" }))
    expect(await screen.findByRole("heading", { name: "Proposed distribution" })).toBeVisible()
    await user.click(screen.getByRole("radio", { name: "Individual requests" }))
    await user.click(await screen.findByRole("button", { name: "Show in rooms: Barbora Šimková" }))
    expect(screen.queryByRole("heading", { name: "Proposed distribution" })).not.toBeInTheDocument()
    const savedParticipant = await screen.findByText("Barbora Šimková", {
      selector: "[data-participant-highlighted] a",
    })
    await user.click(savedParticipant.closest("li")!)
    expect(savedParticipant.closest("li")).not.toHaveAttribute("data-participant-highlighted")
    expect(screen.getByRole("alert")).toHaveTextContent("Unsaved proposal")
    expect(screen.getByRole("link", { name: "Jana Nováková" })).toBeVisible()
    expect(screen.queryByRole("button", { name: /Jana Nováková/ })).not.toBeInTheDocument()
    const savedRow = within(savedParticipant.closest("li")!)
    expect(savedRow.getAllByRole("button")).toHaveLength(1)
    await user.click(savedRow.getByRole("button", { name: "Woman" }))
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Woman")
    expect(
      screen.queryByRole("switch", { name: "Publish the room assignment" }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole("button", { name: /Room actions|Add room|More actions/ }),
    ).not.toBeInTheDocument()
    await user.click(screen.getByRole("radio", { name: "Assignment" }))
    expect(await screen.findByRole("heading", { name: "Proposed distribution" })).toBeVisible()
    expect(screen.getByRole("button", { name: "Edit assignment: Jana Nováková" })).toBeEnabled()
    expect(screen.getByRole("button", { name: "Save distribution" })).toBeEnabled()
  })

  it("shows a proposal failure after switching views in the same term and allows retry", async () => {
    const firstProposal = Promise.withResolvers<never>()
    post.mockImplementationOnce(() => ({ json: () => firstProposal.promise }))
    const { user } = renderRooms("t1", "assignment", { withWish: true })
    const launch = () => screen.getByRole("button", { name: "Propose distribution" })
    await user.click(await screen.findByRole("button", { name: "Propose distribution" }))
    await user.click(screen.getByRole("radio", { name: "Rooms" }))
    expect(screen.getByText("Creating a proposal")).toBeVisible()

    await act(async () => {
      firstProposal.reject(new Error("Request failed"))
      await firstProposal.promise.catch(() => undefined)
    })

    expect(await screen.findByText("The proposal could not be created")).toBeVisible()
    expect(launch()).toBeEnabled()
    post.mockImplementationOnce(() => ({
      json: () =>
        Promise.resolve({
          placements: [{ applicationTermId: "p1", roomId: "r1" }],
          unplaced: [],
          wishes: [],
        }),
    }))
    await user.click(launch())
    expect(await screen.findByRole("heading", { name: "Proposed distribution" })).toHaveFocus()
    expect(screen.queryByText("The proposal could not be created")).not.toBeInTheDocument()
  })

  it("keeps the wish count and the focused view switcher when changing views", async () => {
    const { user } = renderRooms("t2", "assignment", { withWish: true })
    const wishes = await screen.findByRole("radio", {
      name: /^Roommate wishes.*Unfulfilled wishes/,
    })
    expect(wishes).toHaveTextContent("1")
    await user.click(wishes)
    expect(await screen.findByRole("radio", { name: "All: 1" })).toBeVisible()
    expect(wishes).toBeChecked()
    expect(wishes).toHaveFocus()
    await user.keyboard("{ArrowLeft}")
    await waitFor(() => expect(screen.getByRole("radio", { name: "Rooms" })).toHaveFocus())
    expect(wishes).toBeInTheDocument()
    expect(wishes).toHaveTextContent("1")
  })

  it("accepts wishes in a deep link with the chosen term", () => {
    expect(roomsSearchSchema.parse({ view: "wishes", termId: "t2" })).toEqual({
      view: "wishes",
      termId: "t2",
    })
  })

  it("shows wishes, filters and application links without loading rooms for printing", async () => {
    const { user } = renderRooms("t2", "wishes", { failRooms: true, withWish: true })
    expect(await screen.findByText("Tereza Malá")).toBeVisible()
    expect(get).not.toHaveBeenCalledWith("organizer/events/e1/terms/t2/rooms")
    expect(screen.queryByRole("button", { name: "Print" })).not.toBeInTheDocument()
    expect(document.querySelector("[data-print-area]")).not.toBeInTheDocument()
    expect(screen.getByRole("radio", { name: /^Roommate wishes/ })).toBeChecked()
    expect(screen.getByRole("combobox", { name: "Term" })).toBeVisible()
    expect(screen.queryByRole("button", { name: "Add room" })).not.toBeInTheDocument()
    expect(screen.getByRole("radio", { name: "All: 1" })).toBeChecked()
    await user.click(screen.getByRole("radio", { name: "Fulfilled: 0" }))
    expect(screen.queryByText("Tereza Malá")).not.toBeInTheDocument()
    await user.click(screen.getByRole("radio", { name: "Cannot be fulfilled: 1" }))
    expect(screen.getByRole("link", { name: "Jana Nováková" })).toHaveAttribute(
      "href",
      expect.stringContaining("/organizer/events/e1/applications/a1?from=rooms"),
    )
  })

  it("keeps the term selector focused while loading wishes for another term", async () => {
    const { user, onSelectTerm } = renderRooms("t1", "wishes", { withWish: true })
    await screen.findByText("Tereza Malá")
    const selector = screen.getByRole("combobox", { name: "Term" })
    selector.focus()
    await user.keyboard("{Enter}")
    const option = await screen.findByRole("option", { name: /Week 2/ })
    option.focus()
    await user.keyboard("{Enter}")

    expect(onSelectTerm).toHaveBeenCalledWith("t2")
    expect(get).toHaveBeenCalledWith("organizer/events/e1/terms/t2/room-assignments")
    await waitFor(() => expect(selector).toHaveFocus())
  })

  it("shows the empty wishes state without the filters or the count", async () => {
    renderRooms("t2", "wishes")
    expect(
      await screen.findByRole("heading", { name: "Participants have no roommate wishes yet." }),
    ).toBeVisible()
    expect(screen.getByRole("radio", { name: /^Roommate wishes/ })).toBeChecked()
    expect(screen.queryByRole("radiogroup", { name: "Status" })).not.toBeInTheDocument()
  })

  it.each(["assignment", "overview"] as const)(
    "opens the original wishes block in the %s view",
    async (view) => {
      const { user } = renderRooms("t1", view, { withWish: true })
      await user.click(await screen.findByRole("button", { name: "Unfulfilled wishes (1)" }))
      expect(screen.getByRole("button", { name: "All · 1" })).toHaveAttribute(
        "aria-pressed",
        "true",
      )
      expect(screen.getByText("Cannot be fulfilled")).toBeVisible()
    },
  )

  it.each(["assignment", "overview"] as const)(
    "prints the same overview from the %s toolbar",
    async (view) => {
      const print = vi.spyOn(window, "print").mockImplementation(() => undefined)
      const { user } = renderRooms("t2", view)
      await screen.findByRole("radiogroup", { name: "Accommodation view" })
      const trigger = screen.getByRole("button", { name: "Print" })
      expect(trigger.closest(".print\\:hidden")).not.toBeNull()
      await vi.waitFor(() => expect(document.querySelectorAll("[data-print-area]")).toHaveLength(1))
      expect(document.querySelector("[data-print-area]")).toHaveTextContent("Shared room")
      await user.click(trigger)
      expect(print).toHaveBeenCalledOnce()
      print.mockRestore()
    },
  )

  it("cannot print a term without rooms", async () => {
    byTerm.t3 = termRooms("t3", [], "GENDERED")
    renderRooms("t3")
    expect(await screen.findByRole("button", { name: "Print" })).toBeDisabled()
    delete byTerm.t3
  })

  it("keeps the Rooms print action visible and uses the mobile view grid", async () => {
    renderRooms("t1", "overview")
    const print = await screen.findByRole("button", { name: "Print" })
    // No primary action here, so the secondary is not hidden in a „⋯“ menu.
    expect(print).not.toHaveClass("w-full")
    expect(print.parentElement).not.toHaveClass("max-lg:hidden")
    expect(await screen.findByRole("button", { name: "More actions" })).toBeVisible()
    expect(screen.getByRole("radiogroup")).toHaveClass("max-lg:grid", "max-lg:grid-cols-2")
  })

  it.each(["assignment", "overview"] as const)(
    "offers the term capacities link only in the %s room list menu",
    async (view) => {
      const { user } = renderRooms("t1", view)
      const trigger = await screen.findByRole("button", { name: "More actions" })
      expect(trigger).toHaveAttribute("aria-haspopup", "menu")
      expect(trigger).toHaveAttribute("aria-expanded", "false")
      expect(screen.queryByRole("link", { name: "Show term capacities" })).not.toBeInTheDocument()

      trigger.focus()
      await user.keyboard("{Enter}")
      const menu = await screen.findByRole("menu")
      const item = within(menu).getByRole("menuitem", { name: "Show term capacities" })
      expect(item).toHaveAttribute("href", "/organizer/events/e1/terms")

      await user.keyboard("{Escape}")
      expect(screen.queryByRole("menu")).not.toBeInTheDocument()
      expect(trigger).toHaveFocus()
    },
  )

  it("shows the base capacity and extra-bed counts separately from occupancy", async () => {
    renderRooms("t1")
    const table = within(await screen.findByRole("table"))
    expect(table.getByRole("columnheader", { name: "Capacity" })).toBeVisible()
    expect(table.getByRole("columnheader", { name: "Occupancy" })).toBeVisible()
    expect(table.getByText("5000 beds + 2 extra beds")).toBeVisible()
    expect(table.getByText("4 beds", { exact: true })).toBeVisible()
    expect(table.queryByText(/0 extra beds/)).not.toBeInTheDocument()
  })

  async function selectRoomAction(
    user: ReturnType<typeof userEvent.setup>,
    room: string,
    action: string,
  ) {
    const table = await screen.findByRole("table")
    const menu = within(table).getByRole("button", { name: `Room actions – ${room}` })
    await user.click(menu)
    await user.click(await screen.findByRole("menuitem", { name: action }))
    return menu
  }

  it("adds extra beds in a dialog that saves and closes", async () => {
    patch.mockResolvedValue(undefined)
    const { user } = renderRooms("t1")
    const trigger = await selectRoomAction(user, "Men's room", "Edit extra beds")
    const dialog = await screen.findByRole("dialog", { name: "Extra beds in room Men's room" })
    const field = within(dialog).getByLabelText("Number of extra beds")
    expect(field).toHaveValue(1)
    await user.clear(field)
    await user.type(field, "3")
    await user.click(within(dialog).getByRole("button", { name: "Save" }))
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    expect(patch).toHaveBeenCalledWith("organizer/events/e1/terms/t1/rooms/r2/extra-beds", {
      json: { extraBeds: 3 },
    })
    expect(success).toHaveBeenCalledWith("Extra beds saved")
    await waitFor(() => expect(trigger).toHaveFocus())
  })

  it("explains an invalid number in the dialog instead of saving it", async () => {
    const { user } = renderRooms("t1")
    await selectRoomAction(user, "Men's room", "Edit extra beds")
    const dialog = await screen.findByRole("dialog")
    const field = within(dialog).getByLabelText("Number of extra beds")
    await user.clear(field)
    await user.type(field, "0")
    await user.click(within(dialog).getByRole("button", { name: "Save" }))
    expect(await within(dialog).findByText("Enter a whole number, at least 1.")).toBeInTheDocument()
    expect(patch).not.toHaveBeenCalled()
  })

  it("removes the extra beds of a room with a button instead of entering 0", async () => {
    patch.mockResolvedValue(undefined)
    const { user } = renderRooms("t1")
    await selectRoomAction(user, "Gendered room", "Edit extra beds")
    const dialog = await screen.findByRole("dialog", { name: "Extra beds in room Gendered room" })
    expect(within(dialog).getByLabelText("Number of extra beds")).toHaveValue(2)
    await user.click(within(dialog).getByRole("button", { name: "Remove extra beds" }))
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    expect(patch).toHaveBeenCalledWith("organizer/events/e1/terms/t1/rooms/r1/extra-beds", {
      json: { extraBeds: 0 },
    })
  })

  it("shows a shared term without a gender in the room title", async () => {
    renderRooms("t2")
    const table = await screen.findByRole("table")
    expect(within(table).getByText("Shared room")).toBeInTheDocument()
    expect(within(table).queryByRole("img", { name: /Women's|Men's/ })).not.toBeInTheDocument()
    expect(screen.queryByText("Capacity exhausted")).not.toBeInTheDocument()
  })

  it.each(["assignment", "overview"] as const)(
    "adds one or multiple rooms from the card in %s",
    async (view) => {
      const { user } = renderRooms("t1", view)
      const add = await screen.findByRole("button", { name: "Add room" })
      expect(add.closest("[data-slot=card]")).toContainElement(
        screen.getByRole("heading", { name: "Rooms of the selected term" }),
      )
      await user.click(add)
      const dialog = await screen.findByRole("dialog", { name: "Add room" })
      expect(within(dialog).getByRole("radio", { name: "One room" })).toBeChecked()
      await user.click(within(dialog).getByRole("radio", { name: "Multiple rooms at once" }))
      expect(within(dialog).getByRole("button", { name: "Create rooms" })).toBeVisible()
      await user.keyboard("{Escape}")
      await waitFor(() => expect(add).toHaveFocus())
    },
  )

  it("keeps editing and deleting available and opens the room of the term", async () => {
    const { user } = renderRooms("t1")
    const table = await screen.findByRole("table")
    expect(screen.getByRole("button", { name: "Add room" })).toBeEnabled()
    const menu = within(table).getByRole("button", { name: "Room actions – Gendered room" })
    await user.click(menu)
    expect(await screen.findByRole("menuitem", { name: "Delete room" })).toBeEnabled()
    await user.click(screen.getByRole("menuitem", { name: "Edit room" }))
    expect(await screen.findByRole("spinbutton", { name: "Capacity *" })).toHaveValue(5000)
  })

  it("changes the mode through a confirmation, not directly on the page", async () => {
    const { user } = renderRooms("t2", "overview")
    await user.click(await screen.findByRole("button", { name: "More actions" }))
    await user.click(await screen.findByRole("menuitem", { name: /Room mode/ }))
    const dialog = await screen.findByRole("dialog")
    expect(within(dialog).getByText("Change room mode?")).toBeInTheDocument()
    expect(within(dialog).getByRole("group", { name: /Shared room/ })).toBeInTheDocument()
  })

  it("selects another term with the term select", async () => {
    const { user, onSelectTerm } = renderRooms("t1")
    await screen.findByRole("table")
    await user.click(screen.getByRole("combobox", { name: "Term" }))
    await user.click(await screen.findByRole("option", { name: "19–25 Jul 2027 · Week 2" }))
    expect(onSelectTerm).toHaveBeenCalledWith("t2")
  })

  it("records only the observed increase after adding a gendered room", async () => {
    const original = byTerm.t1!
    post.mockImplementationOnce(() => {
      byTerm.t1 = termRooms(
        "t1",
        [
          ...original.rooms,
          { id: "added", name: "New", gender: "FEMALE", capacity: 5, extraBeds: 0, beds: 5 },
        ],
        "GENDERED",
      )
      return Promise.resolve()
    })
    const { client, user } = renderRooms("t1")
    try {
      await user.click(await screen.findByRole("button", { name: "Add room" }))
      const dialog = await screen.findByRole("dialog")
      await user.type(within(dialog).getByLabelText("Room name *"), "New")
      await user.type(within(dialog).getByLabelText("Capacity *"), "5")
      await user.click(within(dialog).getByRole("button", { name: "Add room" }))
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
      expect(client.getQueryData(roomCapacityIncreaseKey("e1", "t1"))).toMatchObject({
        gender: "FEMALE",
        addedBeds: 5,
        capacity: { FEMALE: 5007, MALE: 4 },
      })
    } finally {
      byTerm.t1 = original
    }
  })

  it("reports newly copied rooms, excluding rooms already in the target", async () => {
    const original = byTerm.t1!
    post.mockImplementationOnce(() => {
      byTerm.t1 = termRooms(
        "t1",
        [...original.rooms, { ...byTerm.t3!.rooms[0]!, id: "new-copy" }],
        "GENDERED",
      )
      return Promise.resolve()
    })
    byTerm.t3 = termRooms(
      "t3",
      [{ id: "x", name: "Other", gender: "MALE", capacity: 4, extraBeds: 0, beds: 4 }],
      "GENDERED",
    )
    const { user } = renderRooms("t1", "overview")
    await screen.findByRole("button", { name: "More actions" })
    await user.click(screen.getByRole("button", { name: "More actions" }))
    await user.click(await screen.findByRole("menuitem", { name: "Copy rooms from term…" }))
    const dialog = await screen.findByRole("dialog")
    await user.click(within(dialog).getByRole("combobox", { name: "Source term" }))
    await user.click(await screen.findByRole("option", { name: /Week 3/ }))
    const next = within(dialog).getByRole("button", { name: "Next" })
    await waitFor(() => expect(next).toBeEnabled())
    await user.click(next)
    await user.click(within(dialog).getByRole("button", { name: "Add 1 room" }))
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    expect(post).toHaveBeenCalledWith("organizer/events/e1/terms/t1/rooms/copy", {
      json: { sourceTermId: "t3", strategy: "ADD", includeExtraBeds: false },
    })
    expect(success).toHaveBeenCalledWith("1 room copied")
    byTerm.t1 = original
    expect(screen.queryByText("The copy is done.")).not.toBeInTheDocument()
  })
})
