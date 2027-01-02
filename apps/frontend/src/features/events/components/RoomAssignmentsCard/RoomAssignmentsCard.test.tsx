import { useState } from "react"
import * as Dnd from "@dnd-kit/core"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, createEvent, fireEvent, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, onTestFinished, vi } from "vitest"

import { eventKeys } from "@/lib/queryKeys"
import { renderTestRoute } from "@/test/render-test-route"

import { organizerEventKeys } from "@/features/events/api/queryKeys"
import type {
  RoomAssignments,
  RoomMoveOption,
  RoomWarning,
} from "@/features/events/api/room-assignments"
import { RoomAssignmentsCard } from "@/features/events/components/RoomAssignmentsCard/RoomAssignmentsCard"

// jsdom has no layout, so a drag is driven through the handlers the card gives to the context.
const { dnd } = vi.hoisted(() => ({
  dnd: {
    props: null as null | {
      onDragStart: (e: unknown) => void
      onDragEnd: (e: unknown) => void
      sensors: { sensor: unknown; options: unknown }[]
    },
  },
}))
vi.mock("@dnd-kit/core", async (importOriginal) => {
  const actual = await importOriginal<typeof Dnd>()
  return {
    ...actual,
    DndContext: (props: React.ComponentProps<typeof actual.DndContext>) => {
      dnd.props = props as never
      return <actual.DndContext {...props} />
    },
  }
})

// Radix measures things jsdom doesn't have.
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

const { get, put, post, del, success, error, warnDrop } = vi.hoisted(() => ({
  get: vi.fn(),
  put: vi.fn(),
  post: vi.fn(),
  del: vi.fn(),
  success: vi.fn(),
  warnDrop: vi.fn(),
  error: vi.fn(),
}))
vi.mock("@/lib/api-client", () => ({
  api: { get, put, post, delete: del },
  apiErrorCode: (error?: { code?: string }) => error?.code,
}))
vi.mock("@/lib/notify", () => ({ notify: { success, error, warning: warnDrop } }))

const person = (
  id: string,
  firstName: string,
  lastName: string,
  status = "CONFIRMED",
  isIndividual = false,
) => ({
  applicationTermId: id,
  applicationId: `a-${id}`,
  firstName,
  lastName,
  birthYear: 2011,
  gender: "FEMALE" as const,
  individualAccommodation: isIndividual,
  accommodationRequest: null,
  status: status as "CONFIRMED" | "TO_EVALUATE",
  wishes: [],
})
const room = (
  id: string,
  name: string,
  beds: number,
  participants: ReturnType<typeof person>[] = [],
  extraBeds = 0,
) => ({
  id,
  name,
  capacity: beds - extraBeds,
  extraBeds,
  beds,
  gender: "FEMALE" as const,
  participants,
})
const otherTerm = {
  termId: "t2",
  name: "Week 2",
  startsOn: "2027-07-19",
  endsOn: "2027-07-25",
  rooms: [{ id: "r3-t2", name: "Room C", gender: "FEMALE" as const, beds: 3, freeBeds: 2 }],
}
const member = {
  teamMemberTermId: "stay",
  teamMemberId: "member",
  name: "Marie Veselá",
  function: "Garant",
  gender: "FEMALE" as const,
}
const bedPath = "organizer/events/e1/team/terms/t1/stays/stay/bed"
const teamDrag = (fromRoomId: string | null) => ({
  active: { data: { current: { member, name: member.name, fromRoomId } } },
})

const base = (): RoomAssignments => ({
  eventId: "e1",
  termId: "t1",
  rooms: [
    room("r1", "Room A", 4, [person("p1", "Jana", "Nováková")]),
    room("r2", "Room B", 1, [person("p2", "Eva", "Horká")]),
    room("r3", "Room C", 3),
  ],
  unassigned: [
    { ...person("p3", "Barbora", "Šimková"), alsoInTerms: [otherTerm] },
    { ...person("p4", "Nikola", "Králová", "TO_EVALUATE"), alsoInTerms: [] },
  ],
  warnings: [],
  summary: { violations: 0, acknowledged: 0, confirmedWithoutBed: 0 },
})
const warning = (over: Partial<RoomWarning>): RoomWarning => ({
  kind: "OVERCROWDED",
  roomId: "r2",
  applicationTermId: null,
  acknowledged: false,
  note: null,
  acknowledgedAt: null,
  acknowledgedBy: null,
  ...over,
})

let data = base()
let client = new QueryClient()
const term = { eventId: "e1", termId: "t1", startsOn: "2027-07-12", endsOn: "2027-07-18" }

function TestCard() {
  const [openRoomIds, setOpenRoomIds] = useState(new Set<string>())
  return (
    <RoomAssignmentsCard
      term={term}
      openRoomIds={openRoomIds}
      onToggleRoom={(roomId) =>
        setOpenRoomIds((previous) => {
          const next = new Set(previous)
          if (!next.delete(roomId)) next.add(roomId)
          return next
        })
      }
      onAddRoom={vi.fn()}
      roomActions={(roomId) => <button type="button">{`Actions ${roomId}`}</button>}
    />
  )
}

function renderCard(moveOptions: RoomMoveOption[] = [], search = "") {
  get.mockImplementation((path: string) => ({
    json: () => Promise.resolve(path.endsWith("/move-options") ? moveOptions : data),
  }))
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  renderTestRoute(
    <QueryClientProvider client={client}>
      <TestCard />
    </QueryClientProvider>,
    search,
  )
  return userEvent.setup()
}
const dragFrom = (applicationTermId: string, name: string, fromRoomId: string | null) => ({
  active: { data: { current: { applicationTermId, name, fromRoomId } } },
})
const overRoom = (roomId: string) => ({ over: { data: { current: { roomId } } } })
const drop = (from: ReturnType<typeof dragFrom | typeof teamDrag>, roomId: string) => {
  act(() => dnd.props?.onDragStart(from))
  act(() => dnd.props?.onDragEnd({ ...from, ...overRoom(roomId) }))
}

describe("room assignment", () => {
  beforeEach(() => {
    data = base()
    for (const mock of [get, put, post, del, success, error, warnDrop]) mock.mockReset()
    put.mockResolvedValue(undefined)
    del.mockResolvedValue(undefined)
  })

  it("acknowledges the current room warnings together and shows a later change", async () => {
    const target = room("r1", "Room A", 4)
    const jana = {
      ...person("p1", "Jana", "Nováková"),
      isLocked: true,
      requirementsWarning: {
        id: "wish-1",
        roommateWishesChanged: true,
        individualAccommodationChanged: false,
      },
    }
    const klara = {
      ...person("p5", "Klára", "Novotná"),
      isLocked: true,
      requirementsWarning: {
        id: "accommodation-1",
        roommateWishesChanged: false,
        individualAccommodationChanged: true,
      },
    }
    data.rooms[0] = { ...target, participants: [jana, klara] }
    post.mockImplementationOnce(() => {
      data.rooms[0] = {
        ...target,
        participants: [jana, klara].map((participant) => ({
          ...participant,
          requirementsWarning: null,
        })),
      }
      return Promise.resolve()
    })
    const user = renderCard()
    const table = within(await screen.findByRole("table"))
    const acknowledgeButton = { name: "Acknowledge" }
    expect(table.getByRole("alert")).toHaveTextContent(
      "Jana Nováková changed their roommate wishes.",
    )
    expect(table.getByRole("alert")).toHaveTextContent(
      "Klára Novotná changed their individual accommodation request.",
    )
    await user.click(table.getByRole("button", acknowledgeButton))

    expect(post).toHaveBeenCalledWith(
      "organizer/events/e1/terms/t1/room-assignments/acknowledge-requirements-warnings",
      {
        json: {
          warnings: [
            { applicationTermId: "p1", warningId: "wish-1" },
            { applicationTermId: "p5", warningId: "accommodation-1" },
          ],
        },
      },
    )
    await waitFor(() => expect(table.queryByRole("button", acknowledgeButton)).toBeNull())
    data.rooms[0] = {
      ...target,
      participants: [
        { ...jana, requirementsWarning: { ...jana.requirementsWarning, id: "wish-2" } },
      ],
    }
    await act(async () => {
      await client.invalidateQueries({ queryKey: organizerEventKeys.roomAssignments("e1", "t1") })
    })
    expect(await table.findByRole("button", acknowledgeButton)).toBeVisible()
  })

  it("offers rooms of the participant's gender with the most free beds first in the dialog", async () => {
    data = {
      ...base(),
      rooms: [
        { ...room("r1", "Room A", 2, [person("p1", "Jana", "Nováková")]), gender: "MALE" as const },
        { ...room("r2", "Room B", 1, [person("p2", "Eva", "Horká")]), gender: "FEMALE" as const },
        { ...room("r3", "Room C", 3), gender: "FEMALE" as const },
        { ...room("r4", "Room D", 4), gender: "MALE" as const },
        { ...room("r5", "Room E", 5), gender: "FEMALE" as const },
      ],
    }
    const user = renderCard()
    await user.click(await screen.findByRole("button", { name: "Assign Nikola Králová to a room" }))
    const dialog = await screen.findByRole("dialog")
    const names = within(dialog)
      .getAllByRole("radio")
      .map((radio) => /Room [A-E]/.exec(radio.closest("label")?.textContent ?? "")?.[0])
    expect(names).toEqual(["Room E", "Room C", "Room B", "Room D", "Room A"])
  })

  it("lists the unassigned with their status, the rooms with people and free beds, and the count", async () => {
    data.rooms[0]!.participants.push(person("p5", "Marie", "Malá"))
    const user = renderCard()
    const unassigned = (await screen.findByText("Barbora Šimková")).closest("ul")!
    expect(within(unassigned).getAllByRole("img", { name: "Woman" })).toHaveLength(2)
    expect(screen.getByText("Confirmed")).toBeInTheDocument()
    expect(screen.getByText("Awaiting evaluation")).toBeInTheDocument()
    expect(screen.getByLabelText("Unassigned participants: 2")).toHaveTextContent("2")
    const table = screen.getByRole("table")
    const roomA = within(table).getByRole("row", { name: /Room A/ })
    const preview = within(roomA).getByRole("button", {
      name: "Participants · Jana Nováková +1",
    })
    expect(preview).toHaveTextContent("Jana Nováková +1")
    expect(preview).toHaveAccessibleDescription("Woman")
    const gender = within(roomA).getByRole("button", { name: "Woman" })
    expect(within(gender).getByRole("img", { name: "Woman" })).toBeVisible()
    expect(within(preview).queryByRole("button")).not.toBeInTheDocument()
    await user.click(gender)
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Woman")
    expect(preview).toHaveAttribute("aria-expanded", "false")
    expect(within(roomA).queryByText("Marie Malá")).not.toBeInTheDocument()
    await user.click(preview)
    expect(within(roomA).getAllByRole("img", { name: "Woman" })).toHaveLength(2)
    expect(within(roomA).getByText("Marie Malá")).toBeVisible()
    expect(within(table).getByText("3 free beds")).toBeVisible()
    expect(within(table).getByText("Full")).toBeInTheDocument()
  })

  it("assigns through the dialog without a drag and confirms with a toast", async () => {
    const user = renderCard()
    await user.click(await screen.findByRole("button", { name: "Assign Nikola Králová to a room" }))
    const dialog = await screen.findByRole("dialog")
    expect(within(dialog).getByRole("img", { name: "Woman" })).toBeVisible()
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument()
    await user.tab()
    expect(within(dialog).getByRole("button", { name: "Woman" })).toHaveFocus()
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Woman")
    await user.keyboard("{Escape}")
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument()
    expect(dialog).toBeVisible()
    await user.click(within(dialog).getByRole("radio", { name: /Room C/ }))
    expect(within(dialog).queryByText(/After saving/)).not.toBeInTheDocument()
    await user.click(within(dialog).getByRole("button", { name: "Assign" }))
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    expect(put).toHaveBeenCalledWith("organizer/events/e1/terms/t1/room-assignments/p4", {
      json: { roomId: "r3", alsoTermIds: [] },
    })
    await waitFor(() => expect(success).toHaveBeenCalled())
  })

  it("keeps the room table inside its column: the panel sits beside it only from xl, the table starts at lg", async () => {
    renderCard()
    await screen.findByText("Barbora Šimková")
    // jsdom has no layout, so this guards the breakpoints that stop the table overflowing (1280 px and 1024 px).
    const table = screen.getByRole("table")
    expect(table.closest(".lg\\:block")).not.toBeNull()
    const row = table.closest(".xl\\:flex-row")
    expect(row).not.toBeNull()
    expect(row).not.toHaveClass("md:flex-row")
    expect(
      within(row as HTMLElement)
        .getByLabelText("Unassigned participants: 2")
        .closest(".xl\\:w-72"),
    ).not.toBeNull()
  })

  it("keeps Assign inactive until a room is picked, then shows what is confirmed (#536)", async () => {
    const user = renderCard()
    await user.click(await screen.findByRole("button", { name: "Assign Nikola Králová to a room" }))
    const dialog = await screen.findByRole("dialog")
    const assign = within(dialog).getByRole("button", { name: "Assign" })
    expect(assign).toBeDisabled()
    expect(within(dialog).getByText("No room selected yet.")).toBeInTheDocument()
    await user.click(within(dialog).getByRole("radio", { name: /Room C/ }))
    expect(assign).toBeEnabled()
    const picked = within(dialog).getByText("Room C · 3 free beds")
    // The line is desktop only, so on mobile the box without a sentence must not show.
    expect(picked.parentElement).toHaveClass("max-sm:hidden")
    expect(put).not.toHaveBeenCalled()
  })

  it.each([
    ["desktop", 1280],
    ["360 px", 360],
  ])("scrolls only the room list of 25 rooms, the bar stays (#536, %s)", async (_name, width) => {
    window.innerWidth = width
    data = {
      ...base(),
      rooms: Array.from({ length: 25 }, (_, i) => room(`r${i + 10}`, `Room ${i + 10}`, 3)),
    }
    const user = renderCard()
    await user.click(await screen.findByRole("button", { name: "Assign Nikola Králová to a room" }))
    const dialog = await screen.findByRole("dialog")
    const radios = within(dialog).getAllByRole("radio")
    expect(radios).toHaveLength(25)
    const list = radios[0]!.closest(".overflow-y-auto")
    expect(list).not.toBeNull()
    for (const radio of radios) expect(list).toContainElement(radio)
    for (const name of ["Cancel", "Assign"]) {
      expect(list).not.toContainElement(within(dialog).getByRole("button", { name }))
    }
    expect(within(dialog).getByRole("button", { name: "Assign" })).toBeDisabled()
    await user.click(within(dialog).getByRole("radio", { name: /Room 28/ }))
    expect(within(dialog).getByRole("button", { name: "Assign" })).toBeEnabled()
    expect(within(dialog).getByText(/Room \d+ · 3 free beds/)).toBeInTheDocument()
  })

  describe("a participant in more terms (#539)", () => {
    const openBarbora = async (roomName: RegExp) => {
      const user = renderCard()
      await user.click(
        await screen.findByRole("button", { name: "Assign Barbora Šimková to a room" }),
      )
      const dialog = await screen.findByRole("dialog")
      await user.click(within(dialog).getByRole("radio", { name: roomName }))
      return { user, dialog }
    }
    const withOtherRooms = (
      rooms: { id: string; name: string; beds: number; freeBeds: number }[],
    ) => {
      data = {
        ...base(),
        unassigned: [
          {
            ...person("p3", "Barbora", "Šimková"),
            alsoInTerms: [
              { ...otherTerm, rooms: rooms.map((r) => ({ ...r, gender: "FEMALE" as const })) },
            ],
          },
        ],
      }
    }

    it("ticks the other term where the room has a free bed and assigns both in one step", async () => {
      const { user, dialog } = await openBarbora(/Room C/)
      const checkbox = await within(dialog).findByRole("checkbox", {
        name: /same room in the term .*Room C/,
      })
      expect(checkbox).toBeChecked()
      // The block stays outside the scrolling room list, so scrolling cannot hide it.
      const roomList = within(dialog).getByRole("radiogroup").parentElement
      expect(roomList).toHaveClass("overflow-y-auto")
      expect(roomList).not.toContainElement(checkbox)
      // In a low window the content above the footer scrolls, the buttons stay outside of it.
      const content = roomList!.parentElement
      expect(content).toHaveClass("overflow-y-auto", "min-h-0", "flex-1")
      expect(content).toContainElement(checkbox)
      expect(content).not.toContainElement(within(dialog).getByRole("button", { name: "Assign" }))
      expect(within(dialog).queryByText(/After saving/)).not.toBeInTheDocument()
      // Without a sentence the mobile box is empty, so it must not show.
      expect(within(dialog).getByText("Room C · 3 free beds").parentElement).toHaveClass(
        "max-sm:hidden",
      )
      await user.click(within(dialog).getByRole("button", { name: "Assign" }))
      await waitFor(() => expect(put).toHaveBeenCalled())
      expect(put).toHaveBeenCalledWith("organizer/events/e1/terms/t1/room-assignments/p3", {
        json: { roomId: "r3", alsoTermIds: ["t2"] },
      })
    })

    const watchResizes = () => {
      const callbacks = new Set<(entries: never[]) => void>()
      vi.stubGlobal(
        "ResizeObserver",
        class {
          constructor(private callback: (entries: never[]) => void) {
            callbacks.add(callback)
          }
          observe = vi.fn()
          unobserve = vi.fn()
          disconnect = () => callbacks.delete(this.callback)
        },
      )
      const scroll = vi.spyOn(Element.prototype, "scrollIntoView")
      onTestFinished(() => {
        scroll.mockRestore()
        vi.unstubAllGlobals()
      })
      return () => {
        scroll.mockClear()
        callbacks.forEach((notify) => notify([]))
        return scroll.mock.contexts
      }
    }

    it("scrolls the picked room only inside its list so the other term stays visible", async () => {
      const resize = watchResizes()
      const { dialog } = await openBarbora(/Room C/)
      const list = within(dialog).getByRole("radiogroup").parentElement!
      const picked = within(dialog)
        .getByRole("radio", { name: /Room C/ })
        .closest("label")!
      const terms = within(dialog).getByRole("checkbox").closest("fieldset")!.parentElement!
      Object.defineProperty(list, "clientHeight", { value: 64, configurable: true })
      Object.defineProperties(picked, { offsetTop: { value: 120 }, offsetHeight: { value: 52 } })

      const scrolled = resize()
      expect(list.scrollTop).toBe(108)
      expect(scrolled).not.toContain(picked)
      expect(scrolled).toContain(terms)
      list.scrollTop = 150
      resize()
      expect(list.scrollTop).toBe(120)
      Object.defineProperty(list, "clientHeight", { value: 40 })
      resize()
      expect(list.scrollTop).toBe(126)
    })

    it("reveals the first checked term and its label again after a room change", async () => {
      const resize = watchResizes()
      data.unassigned[0]!.alsoInTerms = [
        { ...otherTerm, termId: "missing", rooms: [] },
        { ...otherTerm, termId: "full", rooms: [{ ...otherTerm.rooms[0]!, freeBeds: 0 }] },
        otherTerm,
        { ...otherTerm, termId: "later", rooms: [{ ...otherTerm.rooms[0]!, freeBeds: 0 }] },
        { ...otherTerm, termId: "other", rooms: [{ ...otherTerm.rooms[0]!, name: "Room A" }] },
      ]
      const { user, dialog } = await openBarbora(/Room C/)
      const [, free, later] = within(dialog).getAllByRole("checkbox")
      const terms = free!.closest("fieldset")!.parentElement!
      expect(resize().at(-1)).toBe(free!.parentElement)

      // Checking the full room expands the footer. The user must not jump to a different offer.
      terms.scrollTop = 75
      await user.click(later!)
      expect(resize().at(-1)).toBe(later!.parentElement)
      expect(terms.scrollTop).toBe(75)

      await user.click(within(dialog).getByRole("radio", { name: /Room A/ }))
      expect(terms.scrollTop).toBe(0)
      const next = within(dialog).getByRole("checkbox", { name: /Room A/ })
      expect(resize().at(-1)).toBe(next.parentElement)
    })

    it("assigns only this term after the tick is removed", async () => {
      const { user, dialog } = await openBarbora(/Room C/)
      await user.click(
        await within(dialog).findByRole("checkbox", { name: /same room in the term/ }),
      )
      await user.click(within(dialog).getByRole("button", { name: "Assign" }))
      await waitFor(() => expect(put).toHaveBeenCalled())
      expect(put).toHaveBeenCalledWith("organizer/events/e1/terms/t1/room-assignments/p3", {
        json: { roomId: "r3", alsoTermIds: [] },
      })
    })

    it("recomputes the offer when another room is picked", async () => {
      const { user, dialog } = await openBarbora(/Room C/)
      await user.click(
        await within(dialog).findByRole("checkbox", { name: /same room in the term/ }),
      )
      await user.click(within(dialog).getByRole("radio", { name: /Room A/ }))
      expect(within(dialog).queryByRole("checkbox")).not.toBeInTheDocument()
      await user.click(within(dialog).getByRole("radio", { name: /Room C/ }))
      expect(
        await within(dialog).findByRole("checkbox", { name: /same room in the term/ }),
      ).toBeChecked()
    })

    it("says why a term is not offered when it has no room of that name", async () => {
      const { dialog } = await openBarbora(/Room A/)
      expect(within(dialog).queryByRole("checkbox")).not.toBeInTheDocument()
      expect(
        await within(dialog).findByText(
          /no room with the same name in the term .*stays unassigned/,
        ),
      ).toBeInTheDocument()
    })

    it("offers a full room of the other term unticked and goes on to the extra bed dialog when ticked", async () => {
      withOtherRooms([{ id: "r3-t2", name: "Room C", beds: 3, freeBeds: 0 }])
      const { user, dialog } = await openBarbora(/Room C/)
      const checkbox = await within(dialog).findByRole("checkbox", {
        name: /Room C.*extra bed will be added/,
      })
      expect(checkbox).toBeEnabled()
      expect(checkbox).not.toBeChecked()
      expect(within(dialog).getByRole("button", { name: "Assign" })).toBeEnabled()
      await user.click(checkbox)
      expect(within(dialog).getByText(/An extra bed will be added in the term/)).toBeInTheDocument()
      await user.click(within(dialog).getByRole("button", { name: "Continue" }))
      expect(put).not.toHaveBeenCalled()
      const confirm = await screen.findByRole("dialog", { name: "Room C: add an extra bed" })
      const boxes = within(confirm).getAllByRole("checkbox")
      expect(boxes).toHaveLength(2)
      expect(boxes[0]!).toBeDisabled()
      expect(boxes[1]!).toBeChecked()
      await user.click(within(confirm).getByRole("button", { name: "Assign as an extra bed" }))
      await waitFor(() => expect(put).toHaveBeenCalled())
      expect(put).toHaveBeenCalledWith("organizer/events/e1/terms/t1/room-assignments/p3", {
        json: { roomId: "r3", alsoTermIds: ["t2"], confirmExtraBed: true },
      })
    })
  })

  describe("the extra bed in every term of the participant (#540)", () => {
    const fullEverywhere = (otherRooms: { name: string; beds: number; freeBeds: number }[]) => {
      data = {
        ...base(),
        unassigned: [
          {
            ...person("p3", "Barbora", "Šimková"),
            alsoInTerms: [
              {
                ...otherTerm,
                rooms: otherRooms.map((r, i) => ({
                  ...r,
                  id: `x${i}-t2`,
                  gender: "FEMALE" as const,
                })),
              },
            ],
          },
        ],
      }
    }
    const dropOnRoomB = async () => {
      const user = renderCard()
      await screen.findByText("Barbora Šimková")
      drop(dragFrom("p3", "Barbora Šimková", null), "r2")
      return {
        user,
        dialog: await screen.findByRole("dialog", { name: "Room B: add an extra bed" }),
      }
    }

    it("adds the extra bed in both terms when the room is full in both", async () => {
      fullEverywhere([{ name: "Room B", beds: 1, freeBeds: 0 }])
      const { user, dialog } = await dropOnRoomB()
      expect(within(dialog).getAllByText("Extra bed +1")).toHaveLength(2)
      expect(within(dialog).queryByText(/After saving/)).not.toBeInTheDocument()
      const boxes = within(dialog).getAllByRole("checkbox")
      expect(boxes[0]!).toBeDisabled()
      expect(boxes[1]!).toBeChecked()
      await user.click(within(dialog).getByRole("button", { name: "Assign as an extra bed" }))
      await waitFor(() => expect(put).toHaveBeenCalled())
      expect(put).toHaveBeenCalledWith("organizer/events/e1/terms/t1/room-assignments/p3", {
        json: { roomId: "r2", alsoTermIds: ["t2"], confirmExtraBed: true },
      })
    })

    it("opens with every term of the participant when Assign picks a room that is full here (button)", async () => {
      fullEverywhere([{ name: "Room B", beds: 1, freeBeds: 0 }])
      const user = renderCard()
      await user.click(
        await screen.findByRole("button", { name: "Assign Barbora Šimková to a room" }),
      )
      const picker = await screen.findByRole("dialog")
      await user.click(within(picker).getByRole("radio", { name: /Room B/ }))
      await user.click(within(picker).getByRole("button", { name: "Assign" }))
      const dialog = await screen.findByRole("dialog", { name: "Room B: add an extra bed" })
      expect(within(dialog).getAllByRole("checkbox")).toHaveLength(2)
      await user.click(within(dialog).getByRole("button", { name: "Assign as an extra bed" }))
      await waitFor(() => expect(put).toHaveBeenCalled())
      expect(put).toHaveBeenCalledWith("organizer/events/e1/terms/t1/room-assignments/p3", {
        json: { roomId: "r2", alsoTermIds: ["t2"], confirmExtraBed: true },
      })
    })

    it("adds the extra bed only in the full terms of three", async () => {
      const third = {
        ...otherTerm,
        termId: "t3",
        startsOn: "2027-07-26",
        endsOn: "2027-08-01",
      }
      data = {
        ...base(),
        unassigned: [
          {
            ...person("p3", "Barbora", "Šimková"),
            alsoInTerms: [
              {
                ...otherTerm,
                rooms: [{ id: "b-t2", name: "Room B", gender: "FEMALE", beds: 3, freeBeds: 2 }],
              },
              {
                ...third,
                rooms: [{ id: "b-t3", name: "Room B", gender: "FEMALE", beds: 1, freeBeds: 0 }],
              },
            ],
          },
        ],
      }
      const user = renderCard()
      await screen.findByText("Barbora Šimková")
      drop(dragFrom("p3", "Barbora Šimková", null), "r2")
      const dialog = await screen.findByRole("dialog", { name: "Room B: add an extra bed" })
      expect(within(dialog).getAllByText("Extra bed +1")).toHaveLength(2)
      expect(within(dialog).getByText("Free bed")).toBeInTheDocument()
      expect(within(dialog).queryByText(/After saving/)).not.toBeInTheDocument()
      await user.click(within(dialog).getByRole("button", { name: "Assign as an extra bed" }))
      await waitFor(() => expect(put).toHaveBeenCalled())
      expect(put).toHaveBeenCalledWith("organizer/events/e1/terms/t1/room-assignments/p3", {
        json: { roomId: "r2", alsoTermIds: ["t2", "t3"], confirmExtraBed: true },
      })
    })

    it("only assigns in the term where the room has a free bed", async () => {
      fullEverywhere([{ name: "Room B", beds: 3, freeBeds: 2 }])
      const { user, dialog } = await dropOnRoomB()
      expect(within(dialog).getAllByText("Extra bed +1")).toHaveLength(1)
      expect(within(dialog).getByText("Free bed")).toBeInTheDocument()
      expect(
        within(dialog).getByText("Assignment only, the room has a free bed"),
      ).toBeInTheDocument()
      expect(within(dialog).queryByText(/After saving/)).not.toBeInTheDocument()
      await user.click(within(dialog).getByRole("button", { name: "Assign as an extra bed" }))
      await waitFor(() => expect(put).toHaveBeenCalled())
      expect(put).toHaveBeenCalledWith("organizer/events/e1/terms/t1/room-assignments/p3", {
        json: { roomId: "r2", alsoTermIds: ["t2"], confirmExtraBed: true },
      })
    })

    it("leaves out a term the organizer unticks", async () => {
      fullEverywhere([{ name: "Room B", beds: 1, freeBeds: 0 }])
      const { user, dialog } = await dropOnRoomB()
      await user.click(within(dialog).getAllByRole("checkbox")[1]!)
      expect(within(dialog).getByText("Not assigned")).toBeInTheDocument()
      await user.click(within(dialog).getByRole("button", { name: "Assign as an extra bed" }))
      await waitFor(() => expect(put).toHaveBeenCalled())
      expect(put).toHaveBeenCalledWith("organizer/events/e1/terms/t1/room-assignments/p3", {
        json: { roomId: "r2", alsoTermIds: [], confirmExtraBed: true },
      })
    })

    it("skips a term without a room of that name and cannot tick it", async () => {
      fullEverywhere([{ name: "Room Z", beds: 3, freeBeds: 2 }])
      const { user, dialog } = await dropOnRoomB()
      expect(within(dialog).getByText("Skipped")).toBeInTheDocument()
      expect(within(dialog).getAllByRole("checkbox")[1]!).toBeDisabled()
      await user.click(within(dialog).getByRole("button", { name: "Assign as an extra bed" }))
      await waitFor(() => expect(put).toHaveBeenCalled())
      expect(put).toHaveBeenCalledWith("organizer/events/e1/terms/t1/room-assignments/p3", {
        json: { roomId: "r2", alsoTermIds: [], confirmExtraBed: true },
      })
    })

    it("says nothing was saved when a term fails, and keeps the dialog open", async () => {
      fullEverywhere([{ name: "Room B", beds: 1, freeBeds: 0 }])
      put.mockRejectedValue(new Error("No room with the same name."))
      const { user, dialog } = await dropOnRoomB()
      await user.click(within(dialog).getByRole("button", { name: "Assign as an extra bed" }))
      expect(await within(dialog).findByText(/Nothing was saved, in any term/)).toBeInTheDocument()
      expect(screen.getByRole("dialog", { name: "Room B: add an extra bed" })).toBeInTheDocument()
      expect(success).not.toHaveBeenCalled()
    })
  })

  it("moves a person through the menu of their chip, the current room is not a choice", async () => {
    const user = renderCard()
    await screen.findByRole("table")
    const cards = screen.getAllByRole("list").find((list) => list.classList.contains("lg:hidden"))
    const card = within(cards!)
      .getAllByRole("listitem")
      .find((item) => within(item).queryByRole("button", { name: "Actions r1" }))!
    await user.click(within(card).getByRole("button", { name: /^Participants · / }))
    await user.click(within(card).getByRole("button", { name: "Actions for Jana Nováková" }))
    const sheet = await screen.findByRole("dialog", { name: "Jana Nováková" })
    expect(sheet).toHaveAccessibleDescription(/Room A/)
    await user.click(within(sheet).getByRole("button", { name: "Move to another room…" }))
    const dialog = await screen.findByRole("dialog")
    expect(within(dialog).getByRole("radio", { name: /Room A.*Current room/ })).toBeDisabled()
    await user.click(within(dialog).getByRole("radio", { name: /Room C/ }))
    expect(within(dialog).queryByText(/After saving/)).not.toBeInTheDocument()
    expect(within(dialog).getByText("Room C · 3 free beds")).toBeVisible()
    await user.click(within(dialog).getByRole("button", { name: "Move" }))
    await waitFor(() => expect(put).toHaveBeenCalled())
    expect(put).toHaveBeenCalledWith("organizer/events/e1/terms/t1/room-assignments/p1", {
      json: { roomId: "r3", move: { sourceRoomId: "r1", otherTerms: [] } },
    })
  })

  it("uses the current room when reopening a move after an outdated assignment", async () => {
    const user = renderCard()
    await screen.findByRole("table")
    const cards = screen.getAllByRole("list").find((list) => list.classList.contains("lg:hidden"))!
    const openMove = async (roomId: string) => {
      const card = within(cards)
        .getByRole("button", { name: `Actions ${roomId}` })
        .closest("li")!
      await user.click(within(card).getByRole("button", { name: /^Participants · / }))
      await user.click(within(card).getByRole("button", { name: "Actions for Jana Nováková" }))
      const sheet = await screen.findByRole("dialog", { name: "Jana Nováková" })
      await user.click(within(sheet).getByRole("button", { name: "Move to another room…" }))
      return screen.findByRole("dialog")
    }

    const dialog = await openMove("r1")
    await user.click(within(dialog).getByRole("radio", { name: /Room C/ }))
    const message = "The rooms or assignments changed. Close this dialog and reopen the move."
    put.mockImplementationOnce(() => {
      data = {
        ...data,
        rooms: [
          room("r1", "Room A", 4),
          room("r2", "Room B", 1, [person("p1", "Jana", "Nováková")]),
          room("r3", "Room C", 3),
        ],
      }
      return Promise.reject(Object.assign(new Error(message), { code: "ROOM_MOVE_OUTDATED" }))
    })
    await user.click(within(dialog).getByRole("button", { name: "Move" }))
    await within(dialog).findByText(message)
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }))

    const reopened = await openMove("r2")
    expect(within(reopened).getByRole("radio", { name: /Room B.*Current room/ })).toBeDisabled()
    await user.click(within(reopened).getByRole("radio", { name: /Room C/ }))
    await user.click(within(reopened).getByRole("button", { name: "Move" }))
    await waitFor(() =>
      expect(put).toHaveBeenLastCalledWith("organizer/events/e1/terms/t1/room-assignments/p1", {
        json: { roomId: "r3", move: { sourceRoomId: "r2", otherTerms: [] } },
      }),
    )
  })

  it("offers other terms of a move, obtains consent for locks and reports the term count", async () => {
    const target = otherTerm.rooms[0]!
    const offers: RoomMoveOption[] = [
      { ...otherTerm, currentAssignment: null },
      {
        ...otherTerm,
        termId: "t3",
        startsOn: "2027-07-26",
        endsOn: "2027-08-01",
        rooms: [{ ...target, id: "full", freeBeds: 0 }],
        currentAssignment: null,
      },
      {
        ...otherTerm,
        termId: "t4",
        startsOn: "2027-08-02",
        endsOn: "2027-08-08",
        rooms: [{ ...target, id: "locked", isLocked: true }],
        currentAssignment: null,
      },
      {
        ...otherTerm,
        termId: "t5",
        startsOn: "2027-08-09",
        endsOn: "2027-08-15",
        rooms: [{ ...target, id: "occupied" }],
        currentAssignment: {
          isLocked: false,
          room: { id: "r14", name: "Room 14", isLocked: false },
        },
      },
      {
        ...otherTerm,
        termId: "t6",
        startsOn: "2027-08-16",
        endsOn: "2027-08-22",
        rooms: [{ ...target, id: "r3-t6" }],
        currentAssignment: {
          isLocked: false,
          room: { id: "r1-t6", name: "room a", isLocked: false },
        },
      },
      {
        ...otherTerm,
        termId: "t7",
        startsOn: "2027-08-23",
        endsOn: "2027-08-29",
        rooms: [],
        currentAssignment: null,
      },
    ]
    const user = renderCard(offers)
    const cards = (await screen.findAllByRole("list")).find((list) =>
      list.classList.contains("lg:hidden"),
    )
    const card = within(cards!)
      .getAllByRole("listitem")
      .find((item) => within(item).queryByRole("button", { name: "Actions r1" }))!
    await user.click(within(card).getByRole("button", { name: /^Participants · / }))
    await user.click(within(card).getByRole("button", { name: "Actions for Jana Nováková" }))
    await user.click(
      within(await screen.findByRole("dialog", { name: "Jana Nováková" })).getByRole("button", {
        name: "Move to another room…",
      }),
    )
    const dialog = within(
      await screen.findByRole("dialog", { name: "Move the participant to another room" }),
    )
    await user.click(dialog.getByRole("radio", { name: /Room C/ }))
    expect(dialog.queryByRole("checkbox")).toBeNull()
    // No minimum height for a move: its second step has a tall footer and "Back" must stay inside.
    expect(dialog.getByRole("radiogroup").parentElement).toHaveClass("min-h-0", "flex-1")
    await user.dblClick(await dialog.findByRole("button", { name: "Continue" }))
    expect(put).not.toHaveBeenCalled()
    expect(dialog.queryByRole("radio")).toBeNull()
    await user.click(dialog.getByRole("button", { name: "Back" }))
    expect(dialog.getByRole("radio", { name: /Room C/ })).toBeChecked()
    await user.click(dialog.getByRole("button", { name: "Continue" }))
    const [free, full, locked, assigned, sameSource, missing] =
      await dialog.findAllByRole("checkbox")
    expect(free).toBeChecked()
    expect(full).not.toBeChecked()
    expect(full).toHaveAccessibleDescription(/an extra bed will be added/)
    expect(locked).not.toBeChecked()
    expect(assigned).not.toBeChecked()
    expect(assigned).toHaveAccessibleDescription(/Current room: Room 14/)
    expect(sameSource).toBeChecked()
    expect(dialog.getByText("Room C · Terms: 3")).toBeVisible()
    expect(missing).toBeDisabled()
    await user.click(locked!)
    expect(dialog.getByText("Room C · Terms: 4")).toBeVisible()
    await user.click(dialog.getByRole("button", { name: "Continue" }))
    let confirmation = within(await screen.findByRole("dialog", { name: "Room C is locked" }))
    expect(put).not.toHaveBeenCalled()
    await user.click(confirmation.getByRole("button", { name: "Back" }))
    const restored = within(
      await screen.findByRole("dialog", { name: "Move the participant to another room" }),
    )
    expect(restored.getAllByRole("checkbox")[2]!).toBeChecked()
    await user.click(restored.getByRole("button", { name: "Continue" }))
    confirmation = within(await screen.findByRole("dialog", { name: "Room C is locked" }))
    await user.click(confirmation.getByRole("button", { name: "Move" }))
    await waitFor(() =>
      expect(success).toHaveBeenCalledWith(
        "Participant moved to the room",
        "Jana Nováková · Room C in 4 terms",
      ),
    )
    expect(put).toHaveBeenCalledWith("organizer/events/e1/terms/t1/room-assignments/p1", {
      json: {
        roomId: "r3",
        confirmedRoomIds: ["locked"],
        move: {
          sourceRoomId: "r1",
          otherTerms: [
            {
              termId: "t2",
              sourceRoomId: null,
              destinationRoomId: "r3-t2",
              confirmExtraBed: false,
              confirmLocked: false,
            },
            {
              termId: "t4",
              sourceRoomId: null,
              destinationRoomId: "locked",
              confirmExtraBed: false,
              confirmLocked: false,
            },
            {
              termId: "t6",
              sourceRoomId: "r1-t6",
              destinationRoomId: "r3-t6",
              confirmExtraBed: false,
              confirmLocked: false,
            },
          ],
        },
      },
    })
  })

  it("removes a person from the room through the menu", async () => {
    const user = renderCard()
    await screen.findByRole("table")
    const cards = screen.getAllByRole("list").find((list) => list.classList.contains("lg:hidden"))
    const card = within(cards!)
      .getAllByRole("listitem")
      .find((item) => within(item).queryByRole("button", { name: "Actions r2" }))!
    await user.click(within(card).getByRole("button", { name: /^Participants · / }))
    await user.click(within(card).getByRole("button", { name: "Actions for Eva Horká" }))
    const sheet = await screen.findByRole("dialog", { name: "Eva Horká" })
    await user.click(within(sheet).getByRole("button", { name: "Remove from room" }))
    await waitFor(() =>
      expect(del).toHaveBeenCalledWith("organizer/events/e1/terms/t1/room-assignments/p2"),
    )
    await waitFor(() =>
      expect(success).toHaveBeenCalledWith("Participant has no room again", "Eva Horká"),
    )
  })

  it("lets a touch swipe scroll and cancels a long press drag without changing assignment", async () => {
    renderCard()
    const participant = await screen.findByRole("button", { name: "Drag Barbora Šimková" })
    const roomRow = screen.getByRole("cell", { name: "Room C" }).closest("tr")
    expect(dnd.props?.sensors).toEqual([
      { sensor: Dnd.MouseSensor, options: { activationConstraint: { distance: 6 } } },
      { sensor: Dnd.TouchSensor, options: { activationConstraint: { delay: 250, tolerance: 8 } } },
    ])

    vi.useFakeTimers()
    try {
      const start = { touches: [{ clientX: 30, clientY: 40 }] }
      fireEvent.touchStart(participant, start)
      const scroll = createEvent.touchMove(participant, {
        touches: [{ clientX: 30, clientY: 80 }],
      })
      fireEvent(participant, scroll)
      act(() => {
        vi.advanceTimersByTime(250)
      })
      expect(scroll.defaultPrevented).toBe(false)
      expect(roomRow).not.toHaveClass("bg-muted")

      fireEvent.touchStart(participant, start)
      act(() => {
        vi.advanceTimersByTime(250)
      })
      expect(roomRow).toHaveClass("bg-muted")

      fireEvent.touchCancel(participant)
      act(() => {
        vi.advanceTimersByTime(50)
      })
      expect(roomRow).not.toHaveClass("bg-muted")
      expect(put).not.toHaveBeenCalled()
      expect(del).not.toHaveBeenCalled()
    } finally {
      vi.useRealTimers()
    }
  })

  it("assigns by dragging an unassigned person onto a room with a free bed", async () => {
    renderCard()
    await screen.findByText("Barbora Šimková")
    drop(dragFrom("p3", "Barbora Šimková", null), "r3")
    await waitFor(() => expect(put).toHaveBeenCalled())
    expect(put).toHaveBeenCalledWith("organizer/events/e1/terms/t1/room-assignments/p3", {
      json: { roomId: "r3", alsoTermIds: [] },
    })
  })

  it("confirms a drop only after the write succeeds", async () => {
    let finish!: () => void
    const saved = new Promise<void>((resolve) => {
      finish = resolve
    })
    put.mockReturnValueOnce(saved)
    renderCard()
    await screen.findByText("Barbora Šimková")
    drop(dragFrom("p3", "Barbora Šimková", null), "r3")
    await waitFor(() => expect(put).toHaveBeenCalled())
    expect(success).not.toHaveBeenCalled()
    expect(screen.getByLabelText("Unassigned participants: 2")).toHaveTextContent("2")
    await act(async () => {
      finish()
      await saved
    })
    await waitFor(() => expect(success).toHaveBeenCalledTimes(1))
  })

  it("asks before a full room takes someone as an extra bed, and cancelling changes nothing", async () => {
    const user = renderCard()
    await screen.findByText("Barbora Šimková")
    drop(dragFrom("p4", "Nikola Králová", null), "r2")
    const dialog = await screen.findByRole("dialog", { name: "Room B is full" })
    expect(within(dialog).getByText("1 + 1 extra bed")).toBeInTheDocument()
    expect(dialog).toHaveAccessibleDescription(
      "After you confirm, the room gets an extra bed (+1 bed) in this term.",
    )
    expect(put).not.toHaveBeenCalled()
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }))
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    expect(put).not.toHaveBeenCalled()
  })

  it("assigns as an extra bed after the confirmation (drag)", async () => {
    const user = renderCard()
    await screen.findByText("Barbora Šimková")
    drop(dragFrom("p4", "Nikola Králová", null), "r2")
    const dialog = await screen.findByRole("dialog", { name: "Room B is full" })
    await user.click(within(dialog).getByRole("button", { name: "Assign as an extra bed" }))
    await waitFor(() => expect(put).toHaveBeenCalled())
    expect(put).toHaveBeenCalledWith("organizer/events/e1/terms/t1/room-assignments/p4", {
      json: { roomId: "r2", alsoTermIds: [], confirmExtraBed: true },
    })
    await waitFor(() => expect(success).toHaveBeenCalled())
  })

  it("moves a person into a full room as an extra bed through the dialog", async () => {
    const user = renderCard()
    await user.click(await screen.findByRole("button", { name: "Assign Nikola Králová to a room" }))
    const dialog = await screen.findByRole("dialog")
    await user.click(within(dialog).getByRole("radio", { name: /Room B/ }))
    await user.click(within(dialog).getByRole("button", { name: "Assign" }))
    const confirm = await screen.findByRole("dialog", { name: "Room B is full" })
    await user.click(within(confirm).getByRole("button", { name: "Assign as an extra bed" }))
    await waitFor(() => expect(put).toHaveBeenCalled())
    expect(put).toHaveBeenCalledWith("organizer/events/e1/terms/t1/room-assignments/p4", {
      json: { roomId: "r2", alsoTermIds: [], confirmExtraBed: true },
    })
  })

  describe("individual accommodation (US-38)", () => {
    it("marks who asked for it, among the unassigned and in a room, and still lets them be assigned", async () => {
      data = {
        ...base(),
        rooms: [
          room("r1", "Room A", 4, [person("p1", "Jana", "Nováková", "CONFIRMED", true)]),
          room("r2", "Room B", 1, [person("p2", "Eva", "Horká")]),
        ],
        unassigned: [
          { ...person("p3", "Barbora", "Šimková", "TO_EVALUATE", true), alsoInTerms: [] },
          { ...person("p4", "Nikola", "Králová"), alsoInTerms: [] },
        ],
      }
      const user = renderCard()
      expect(await screen.findByText("Barbora Šimková")).toBeInTheDocument()
      expect(screen.getByText("Awaiting evaluation")).toBeInTheDocument()
      expect(screen.getByRole("button", { name: "Individual · Barbora Šimková" })).toBeVisible()
      const table = screen.getByRole("table")
      const roomA = within(table).getByRole("row", { name: /Room A/ })
      const roomB = within(table).getByRole("row", { name: /Room B/ })
      await user.click(within(roomA).getByRole("button", { name: /^Participants · / }))
      await user.click(within(roomB).getByRole("button", { name: /^Participants · / }))
      expect(
        within(roomA).getByRole("button", { name: "Individual · Jana Nováková" }),
      ).toBeVisible()
      expect(within(roomB).getByRole("button", { name: "Actions for Eva Horká" })).toBeVisible()
      expect(screen.getByRole("button", { name: "Assign Barbora Šimková to a room" })).toBeEnabled()
    })

    it("shows the note of the request in a tooltip on the badge", async () => {
      data = {
        ...base(),
        unassigned: [
          {
            ...person("p3", "Barbora", "Šimková", "CONFIRMED", true),
            accommodationRequest: "Needs a quiet room near the nurse",
            alsoInTerms: [],
          },
        ],
      }
      const user = renderCard()
      const trigger = await screen.findByRole("button", { name: "Individual · Barbora Šimková" })
      await user.click(trigger)
      expect(
        await screen.findByRole("dialog", { name: "Individual · Barbora Šimková" }),
      ).toHaveTextContent("Needs a quiet room near the nurse")
      await user.keyboard("{Escape}")
      expect(screen.queryByText("Needs a quiet room near the nurse")).not.toBeInTheDocument()
      expect(trigger).toHaveFocus()
      await user.unhover(trigger)
      await user.hover(trigger)
      expect(
        (await screen.findAllByText("Needs a quiet room near the nurse")).length,
      ).toBeGreaterThan(0)
    })

    it("does not count them in the people of the mixed gender warning", async () => {
      const man = { ...person("p6", "Tomáš", "Dvořák"), gender: "MALE" as never }
      const partner = { ...person("p7", "Lucie", "Veselá", "CONFIRMED", true) }
      data = {
        ...base(),
        rooms: [room("r1", "Room A", 4, [person("p1", "Jana", "Nováková"), man, partner])],
        warnings: [warning({ kind: "MIXED_GENDER", roomId: "r1" })],
        summary: { violations: 1, acknowledged: 0, confirmedWithoutBed: 0 },
      }
      renderCard()
      // The text is on the page twice (desktop table and mobile card); both count the same.
      const texts = await screen.findAllByText(
        "Mixed genders: 1 woman and 1 man. Lucie Veselá has individual accommodation and is excluded from the count.",
      )
      expect(texts.length).toBeGreaterThan(0)
      expect(screen.queryByText("Mixed genders: 2 women and 1 man.")).not.toBeInTheDocument()
    })
  })

  describe("room rule warnings (US-37)", () => {
    const overcrowded = () => {
      data = {
        ...base(),
        rooms: [
          room("r1", "Room A", 4, [person("p1", "Jana", "Nováková")]),
          room("r2", "Room B", 1, [person("p2", "Eva", "Horká"), person("p5", "Iva", "Malá")]),
        ],
        warnings: [
          warning({}),
          warning({ kind: "CONFIRMED_WITHOUT_BED", roomId: null, applicationTermId: "p3" }),
        ],
        summary: { violations: 1, acknowledged: 0, confirmedWithoutBed: 1 },
      }
    }

    it("says the assignment has not started while nobody is in a room", async () => {
      data = {
        ...base(),
        rooms: [room("r1", "Room A", 4), room("r2", "Room B", 1)],
      }
      renderCard()
      expect(await screen.findByText("Room assignment has not started yet")).toBeInTheDocument()
    })

    it("says the rules are followed when there is no warning", async () => {
      renderCard()
      expect(await screen.findByText("Room rules are followed")).toBeInTheDocument()
    })

    it("counts the broken rules and marks the room", async () => {
      overcrowded()
      renderCard()
      expect(await screen.findByText("rule broken")).toBeInTheDocument()
      expect(screen.queryByText("confirmed without a bed")).not.toBeInTheDocument()
      const table = screen.getByRole("table")
      expect(within(table).getByText("Overcrowded room · Occupancy: 2 / 1.")).toBeInTheDocument()
      expect(within(table).queryByText("Overcrowded")).not.toBeInTheDocument()
      expect(within(table).getByRole("button", { name: "Over capacity: 1" })).toBeInTheDocument()
    })

    it("confirms a warning with a note the organizer types", async () => {
      overcrowded()
      post.mockResolvedValue(undefined)
      const user = renderCard()
      const table = await screen.findByRole("table")
      await user.click(within(table).getByRole("button", { name: "Confirm with a note" }))
      const dialog = await screen.findByRole("dialog", { name: "Confirm the warning" })
      expect(within(dialog).getByText("Overcrowded · Occupancy: 2 / 1")).toBeVisible()
      expect(
        within(dialog).getByText("Only the organizers of the event see the note."),
      ).toBeInTheDocument()
      await user.type(within(dialog).getByLabelText("Note"), "Family with a child")
      await user.click(within(dialog).getByRole("button", { name: "Confirm the warning" }))
      await waitFor(() => expect(post).toHaveBeenCalled())
      expect(post).toHaveBeenCalledWith(
        "organizer/events/e1/terms/t1/room-warnings/acknowledgements",
        { json: { kind: "OVERCROWDED", roomId: "r2", note: "Family with a child" } },
      )
    })

    it("shows a confirmed warning only as a quiet mark with its note in a tooltip and does not count it", async () => {
      const user = userEvent.setup()
      overcrowded()
      data = {
        ...data,
        warnings: [
          warning({
            acknowledged: true,
            note: "Family with a child",
            acknowledgedBy: "Eva Malá",
            acknowledgedAt: "2026-11-12T10:00:00.000Z",
          }),
        ],
        summary: { violations: 0, acknowledged: 1, confirmedWithoutBed: 0 },
      }
      renderCard()
      const table = await screen.findByRole("table")
      // No strip with text: just a small mark; the note shows only on hover or focus.
      expect(within(table).queryByText("Note: Family with a child")).not.toBeInTheDocument()
      expect(
        within(table).queryByRole("button", { name: /^Over capacity/ }),
      ).not.toBeInTheDocument()
      const mark = within(table).getByRole("button", { name: "Overcrowding confirmed" })
      await user.hover(mark)
      expect((await screen.findAllByText("Note: Family with a child")).length).toBeGreaterThan(0)
      expect(
        within(table).queryByRole("button", { name: "Confirm with a note" }),
      ).not.toBeInTheDocument()
      expect(screen.getByText("Room rules are followed")).toBeInTheDocument()
    })

    it("does not check mixed genders in shared rooms and says so", async () => {
      overcrowded()
      data = { ...data, rooms: data.rooms.map((item) => ({ ...item, gender: null })) }
      renderCard()
      expect(
        await screen.findByText("Mixed genders are not checked in shared rooms."),
      ).toBeInTheDocument()
    })

    // A gendered term with only individual rooms (no gender) is not a shared-rooms term.
    it("does not call a term with only individual rooms shared", async () => {
      overcrowded()
      data = {
        ...data,
        rooms: data.rooms.map((item) => ({ ...item, gender: null, individual: true })),
      }
      renderCard()
      await screen.findByText("Barbora Šimková")
      expect(
        screen.queryByText("Mixed genders are not checked in shared rooms."),
      ).not.toBeInTheDocument()
    })
  })

  // An assignment can change the capacity, so the other pages of the event refetch.
  it("marks the rooms and occupancy of the event stale after an assignment", async () => {
    renderCard()
    await screen.findByText("Barbora Šimková")
    const keys = [organizerEventKeys.rooms("e1", "t1"), [...eventKeys.detail("e1"), "occupancy"]]
    for (const key of keys) client.setQueryData(key, {})
    drop(dragFrom("p1", "Jana Nováková", "r1"), "r3")
    await waitFor(() => expect(put).toHaveBeenCalled())
    await waitFor(() => {
      for (const key of keys) expect(client.getQueryState(key)?.isInvalidated).toBe(true)
    })
  })

  it("moves a person by dragging their chip onto another room", async () => {
    renderCard()
    await screen.findByText("Barbora Šimková")
    drop(dragFrom("p1", "Jana Nováková", "r1"), "r3")
    await waitFor(() => expect(put).toHaveBeenCalled())
    expect(put).toHaveBeenCalledWith("organizer/events/e1/terms/t1/room-assignments/p1", {
      json: { roomId: "r3", alsoTermIds: [] },
    })
    await waitFor(() =>
      expect(success).toHaveBeenCalledWith(
        "Participant moved to the room",
        "Jana Nováková · Room C · Women's",
      ),
    )
  })

  it("drops an unassigned team member using the team stay, never an application", async () => {
    data.unassignedTeam = [member]
    renderCard()
    expect(
      await screen.findByRole("button", { name: "Drag team member Marie Veselá" }),
    ).toBeVisible()
    drop(teamDrag(null), "r1")
    await waitFor(() => expect(put).toHaveBeenCalledWith(bedPath, { json: { roomId: "r1" } }))
  })

  it("warns about a second drop while the first bed change is saving", async () => {
    data.unassignedTeam = [member]
    let finish!: () => void
    put.mockReturnValueOnce(
      new Promise<void>((resolve) => {
        finish = resolve
      }),
    )
    renderCard()
    await screen.findByText("Barbora Šimková")
    drop(teamDrag(null), "r1")
    await waitFor(() => expect(put).toHaveBeenCalledOnce())
    drop(teamDrag(null), "r2")
    expect(warnDrop).toHaveBeenCalledWith(
      "Wait for the previous bed assignment to finish, then drag again.",
    )
    expect(put).toHaveBeenCalledOnce()
    finish()
    await waitFor(() => expect(success).toHaveBeenCalled())
  })

  it("names the team member removed by dropping on the unassigned panel", async () => {
    data.rooms[0]!.team = [member]
    renderCard()
    await screen.findByText("Barbora Šimková")
    const from = teamDrag("r1")
    act(() => dnd.props?.onDragStart(from))
    act(() =>
      dnd.props?.onDragEnd({ ...from, over: { data: { current: { isUnassigned: true } } } }),
    )
    await waitFor(() =>
      expect(success).toHaveBeenCalledWith("Team member has no room again", member.name),
    )
  })

  it("keeps the team identity together between the drag handle and menu", async () => {
    data.rooms[0]!.team = [member]
    const user = renderCard()
    const [toggle] = await screen.findAllByRole("button", {
      name: /Participants · Participants: 1 · Team: 1/,
    })
    expect(within(toggle!).queryByRole("img")).not.toBeInTheDocument()
    expect(toggle).not.toHaveAccessibleDescription()
    await user.click(toggle!)
    const [handle] = await screen.findAllByRole("button", { name: "Drag team member Marie Veselá" })
    const identity = handle!.nextElementSibling!
    expect(identity).toHaveTextContent(member.name)
    expect(identity).toHaveTextContent(member.function)
    expect(identity).toHaveTextContent("Team")
    expect(
      within(identity.nextElementSibling as HTMLElement).getByRole("button", {
        name: "Actions for team member Marie Veselá",
      }),
    ).toBeEnabled()
  })

  it("confirms locks once and requires explicit approval after a team capacity warning", async () => {
    data.rooms[0]!.team = [member]
    data.rooms[0]!.isLocked = true
    put.mockRejectedValueOnce({ code: "TEAM_BED_OVER_CAPACITY" })
    const user = renderCard()
    await screen.findByText("Barbora Šimková")
    drop(teamDrag("r1"), "r1")
    drop(teamDrag("r1"), "r2")
    const warning = await screen.findByRole("dialog", { name: "Room A is locked" })
    expect(put).not.toHaveBeenCalled()
    await user.click(within(warning).getByRole("button", { name: "Move" }))
    const confirm = await screen.findByRole("button", { name: "Assign anyway" })
    expect(put).toHaveBeenCalledTimes(1)
    expect(put).toHaveBeenCalledWith(bedPath, { json: { roomId: "r2", confirmedRoomIds: ["r1"] } })
    await user.click(confirm)
    await waitFor(() =>
      expect(put).toHaveBeenLastCalledWith(bedPath, {
        json: { roomId: "r2", confirmOverCapacity: true, confirmedRoomIds: ["r1"] },
      }),
    )
  })

  it("confirms before dragging a participant into a locked room", async () => {
    data.rooms[2]!.isLocked = true
    const user = renderCard()
    await screen.findByText("Barbora Šimková")
    const participant = dragFrom("p1", "Jana Nováková", "r1")
    drop(participant, "r3")
    const warning = await screen.findByRole("dialog", { name: "Room C is locked" })
    expect(put).not.toHaveBeenCalled()
    await user.click(within(warning).getByRole("button", { name: "Back" }))
    expect(put).not.toHaveBeenCalled()

    drop(participant, "r3")
    await user.click(
      within(await screen.findByRole("dialog", { name: "Room C is locked" })).getByRole("button", {
        name: "Move",
      }),
    )
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith("organizer/events/e1/terms/t1/room-assignments/p1", {
        json: { roomId: "r3", alsoTermIds: [], confirmedRoomIds: ["r3"] },
      }),
    )
  })

  it("requires confirmation when dragging a locked participant to another room", async () => {
    data.rooms[0]!.participants[0] = { ...person("p1", "Jana", "Nováková"), isLocked: true }
    const user = renderCard()
    await screen.findByText("Barbora Šimková")
    drop(dragFrom("p1", "Jana Nováková", "r1"), "r3")
    const warning = await screen.findByRole("dialog", { name: "Move locked assignment?" })
    expect(put).not.toHaveBeenCalled()
    await user.click(within(warning).getByRole("button", { name: "Continue to move" }))
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith("organizer/events/e1/terms/t1/room-assignments/p1", {
        json: { roomId: "r3", alsoTermIds: [], confirmLocked: true },
      }),
    )
  })

  it("removes a person from the room by dropping their chip on the unassigned panel", async () => {
    renderCard()
    await screen.findByText("Barbora Šimková")
    const from = dragFrom("p1", "Jana Nováková", "r1")
    act(() => dnd.props?.onDragStart(from))
    act(() =>
      dnd.props?.onDragEnd({ ...from, over: { data: { current: { isUnassigned: true } } } }),
    )
    await waitFor(() =>
      expect(del).toHaveBeenCalledWith("organizer/events/e1/terms/t1/room-assignments/p1"),
    )
    await waitFor(() =>
      expect(success).toHaveBeenCalledWith("Participant has no room again", "Jana Nováková"),
    )
  })

  it("sends both removal confirmations in the query without a DELETE body", async () => {
    data.rooms[0]!.isLocked = true
    data.rooms[0]!.participants[0]!.isLocked = true
    const user = renderCard()
    await screen.findByText("Barbora Šimková")
    const from = dragFrom("p1", "Jana Nováková", "r1")
    act(() => dnd.props?.onDragStart(from))
    act(() =>
      dnd.props?.onDragEnd({ ...from, over: { data: { current: { isUnassigned: true } } } }),
    )

    const participantWarning = await screen.findByRole("dialog", {
      name: "Remove locked assignment?",
    })
    expect(del).not.toHaveBeenCalled()
    await user.click(within(participantWarning).getByRole("button", { name: "Remove from room" }))
    const roomWarning = await screen.findByRole("dialog", { name: "Room A is locked" })
    expect(del).not.toHaveBeenCalled()
    await user.click(within(roomWarning).getByRole("button", { name: "Remove from room" }))

    await waitFor(() =>
      expect(del).toHaveBeenCalledWith("organizer/events/e1/terms/t1/room-assignments/p1", {
        searchParams: new URLSearchParams({ confirmLocked: "true", confirmedRoomIds: "r1" }),
      }),
    )
  })

  it("ignores an unassigned person dropped back on the unassigned panel", async () => {
    renderCard()
    await screen.findByText("Barbora Šimková")
    const from = dragFrom("p3", "Barbora Šimková", null)
    act(() => dnd.props?.onDragStart(from))
    act(() =>
      dnd.props?.onDragEnd({ ...from, over: { data: { current: { isUnassigned: true } } } }),
    )
    expect(del).not.toHaveBeenCalled()
  })

  it("does nothing when a chip is dropped on its own room", async () => {
    renderCard()
    await screen.findByText("Barbora Šimková")
    drop(dragFrom("p1", "Jana Nováková", "r1"), "r1")
    expect(put).not.toHaveBeenCalled()
  })

  it("pages a long list of the unassigned", async () => {
    data = {
      ...base(),
      unassigned: Array.from({ length: 11 }, (_, index) => ({
        ...person(`u${index}`, "Test", `Osoba${String(index).padStart(2, "0")}`),
        alsoInTerms: [],
      })),
    }
    const user = renderCard()
    expect(await screen.findByText("Test Osoba00")).toBeInTheDocument()
    expect(screen.getByText("Test Osoba09")).toBeInTheDocument()
    expect(screen.queryByText("Test Osoba10")).not.toBeInTheDocument()
    expect(screen.getByText("1–10 / 11")).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Next page" }))
    expect(await screen.findByText("Test Osoba10")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Page 2" })).toHaveAttribute("aria-current", "page")
    expect(screen.getByRole("button", { name: "Next page" })).toBeDisabled()
    expect(screen.queryByText("Test Osoba00")).not.toBeInTheDocument()
  })

  it("lets the organizer clear a saved search when few participants remain", async () => {
    const user = renderCard([], "?personQ=zzz")
    expect(await screen.findByText("No participant with this name.")).toBeVisible()
    const search = screen.getByRole("searchbox", { name: "Search unassigned participants" })
    await user.clear(search)
    expect(
      await screen.findByRole("button", { name: "Assign Nikola Králová to a room" }),
    ).toBeVisible()
    expect(search).not.toBeInTheDocument()
  })

  it("searches the unassigned by name once the list is long", async () => {
    data = {
      ...base(),
      unassigned: Array.from({ length: 11 }, (_, index) => ({
        ...person(`u${index}`, "Test", `Osoba${String(index).padStart(2, "0")}`),
        alsoInTerms: [],
      })),
    }
    const user = renderCard()
    const search = await screen.findByRole("searchbox", { name: "Search unassigned participants" })
    await user.type(search, "Osoba10")
    expect(await screen.findByText("Test Osoba10")).toBeInTheDocument()
    expect(screen.queryByText("Test Osoba00")).not.toBeInTheDocument()
    await user.clear(search)
    await user.type(search, "zzz")
    expect(await screen.findByText("No participant with this name.")).toBeInTheDocument()
  })

  it("says when the room warnings appear while nobody is assigned", async () => {
    data = { ...base(), rooms: base().rooms.map((item) => ({ ...item, participants: [] })) }
    renderCard()
    expect(await screen.findByText("Shown after the first assignment.")).toBeInTheDocument()
  })

  it("shows the empty states: no rooms, no confirmed, all assigned", async () => {
    data = { ...base(), rooms: [] }
    renderCard()
    expect(await screen.findByText("Rooms of this term will appear here.")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Add room" })).toBeEnabled()
    expect(screen.getByRole("button", { name: "Assign Nikola Králová to a room" })).toBeDisabled()
  })

  it("tells when there are no confirmed participants", async () => {
    data = {
      ...base(),
      unassigned: [],
      rooms: base().rooms.map((item) => ({ ...item, participants: [] })),
    }
    renderCard()
    expect(
      await screen.findByText("There are no confirmed participants in this term yet."),
    ).toBeInTheDocument()
  })

  it("tells when everyone is assigned", async () => {
    data = { ...base(), unassigned: [] }
    renderCard()
    expect(
      await screen.findByText("All participants of this term are assigned to rooms."),
    ).toBeInTheDocument()
    expect(screen.getByLabelText("Unassigned participants: 0")).toHaveTextContent("0")
  })

  it("shows the rooms as cards at 360 px and keeps the count in a bar once the list is scrolled away", async () => {
    window.innerWidth = 360
    let notify: (
      entries: { isIntersecting: boolean; boundingClientRect: { bottom: number } }[],
    ) => void = () => undefined
    vi.stubGlobal(
      "IntersectionObserver",
      class {
        constructor(callback: typeof notify) {
          notify = callback
        }
        observe = vi.fn()
        disconnect = vi.fn()
      },
    )
    renderCard()
    await screen.findByText("Barbora Šimková")
    expect(screen.getAllByText(/^Room A/).length).toBe(2)
    expect(screen.getByText("Room rules are followed")).toBeInTheDocument()
    expect(screen.getAllByRole("button", { name: "Actions r1" }).length).toBe(2)
    expect(
      screen.queryByRole("status", { name: "Unassigned participants" }),
    ).not.toBeInTheDocument()
    act(() => notify([{ isIntersecting: false, boundingClientRect: { bottom: -10 } }]))
    expect(
      await screen.findByRole("status", { name: "Unassigned participants" }),
    ).toHaveTextContent("Unassigned participants2")
    vi.unstubAllGlobals()
  })
})
