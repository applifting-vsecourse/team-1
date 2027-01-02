import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { footerButtonNames } from "@/test/dialog-footer"

import type { TermRooms } from "@/features/events/api/rooms"
import { CopyRoomsDialog } from "@/features/events/components/CopyRoomsDialog/CopyRoomsDialog"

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
Element.prototype.scrollIntoView = vi.fn()

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock("@/lib/api-client", () => ({ api: { get, post }, apiErrorCode: () => undefined }))

const termRooms = (termId: string, rooms: TermRooms["rooms"]): TermRooms => ({
  eventId: "e1",
  eventName: "Summer camp",
  organizationName: "Camp",
  termId,
  termName: termId,
  startsOn: "2027-07-12",
  endsOn: "2027-07-18",
  roomMode: "GENDERED",
  roomsPublished: false,
  rooms,
  capacity: {
    FEMALE: 0,
    MALE: 0,
    total: rooms.reduce((n, room) => n + room.capacity + room.extraBeds, 0),
  },
})
const sourceRooms = [
  { id: "a", name: "A", capacity: 4, extraBeds: 0, beds: 4, gender: "FEMALE" as const },
  { id: "b", name: "B", capacity: 6, extraBeds: 0, beds: 6, gender: "MALE" as const },
]
const ownRoom = [
  { id: "o", name: "Own", capacity: 3, extraBeds: 0, beds: 3, gender: "MALE" as const },
]
const sourceTerms = [
  {
    id: "t2",
    name: "Week 2",
    startsOn: "2027-07-19",
    endsOn: "2027-07-25",
    roomCount: 2,
    roomMode: "GENDERED" as const,
  },
  {
    id: "t3",
    name: "Week 3",
    startsOn: "2027-07-26",
    endsOn: "2027-08-01",
    roomCount: 1,
    roomMode: "SHARED" as const,
  },
]

function renderDialog(
  target: TermRooms,
  source: TermRooms["rooms"] = sourceRooms,
  availableTerms = sourceTerms,
) {
  get.mockImplementation(() => ({
    json: () => Promise.resolve(termRooms("t2", source)),
  }))
  post.mockResolvedValue(undefined)
  const onCopied = vi.fn().mockResolvedValue(undefined)
  const onClose = vi.fn()
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <CopyRoomsDialog
        target={target}
        sourceTerms={availableTerms}
        onClose={onClose}
        onCopied={onCopied}
      />
    </QueryClientProvider>,
  )
  return { onCopied, onClose, user: userEvent.setup() }
}

async function reviewCopy(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: "Next" }))
}

async function pickSource(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("combobox", { name: "Source term" }))
  expect(
    await screen.findByRole("option", { name: /Week 3.*different room mode/ }),
  ).toHaveAttribute("aria-disabled", "true")
  await user.click(screen.getByRole("option", { name: /Week 2 · rooms by gender/ }))
  await screen.findByRole("checkbox", { name: "Copy extra beds as well" })
}

describe("copying rooms into a term", () => {
  beforeEach(() => {
    get.mockReset()
    post.mockReset()
  })

  it("puts Back before the main action (#757)", async () => {
    const { user } = renderDialog(termRooms("t1", []))
    await pickSource(user)
    await reviewCopy(user)
    const names = footerButtonNames()
    expect(names.at(-1)).toBe("Copy rooms")
    expect(names.indexOf("Back")).toBeLessThan(names.indexOf("Copy rooms"))
  })

  it("stays open on the source step after a double click on Back", async () => {
    const { user, onClose } = renderDialog(termRooms("t1", []))
    await pickSource(user)
    await reviewCopy(user)
    await user.dblClick(screen.getByRole("button", { name: "Back" }))
    expect(onClose).not.toHaveBeenCalled()
    expect(screen.getByRole("combobox", { name: "Source term" })).toBeInTheDocument()
  })

  it("explains when all compatible source terms have no rooms", () => {
    renderDialog(
      termRooms("t1", []),
      [],
      sourceTerms.map((term) => ({ ...term, roomCount: term.roomMode === "SHARED" ? 1 : 0 })),
    )
    expect(screen.getByText("No rooms to copy")).toBeInTheDocument()
    expect(screen.getByRole("combobox", { name: "Source term" })).toBeDisabled()
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled()
  })

  it("previews the copy into an empty term and omits extra beds by default", async () => {
    const { user, onCopied, onClose } = renderDialog(termRooms("t1", []))
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled()
    await pickSource(user)
    await reviewCopy(user)
    expect(screen.getByText("Rooms: 2 · Beds: 10")).toBeInTheDocument()
    expect(screen.getByText("Will be copied")).toBeInTheDocument()
    expect(screen.queryByRole("radiogroup")).not.toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Copy rooms" }))
    expect(post).toHaveBeenCalledWith("organizer/events/e1/terms/t1/rooms/copy", {
      json: { sourceTermId: "t2", strategy: "ADD", includeExtraBeds: false },
    })
    expect(onCopied).toHaveBeenCalled()
    expect(onClose).toHaveBeenCalled()
  })

  it("adds to the existing rooms by default and says what will be left", async () => {
    const { user, onCopied } = renderDialog(termRooms("t1", ownRoom))
    await pickSource(user)
    await reviewCopy(user)
    expect(screen.getByText("Add the copied rooms?")).toBeInTheDocument()
    expect(screen.getByText(/After copying · Rooms: 3 · Beds: 13/)).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Add 2 rooms" }))
    expect(post).toHaveBeenCalledWith("organizer/events/e1/terms/t1/rooms/copy", {
      json: { sourceTermId: "t2", strategy: "ADD", includeExtraBeds: false },
    })
    expect(onCopied).toHaveBeenCalled()
  })

  it("replaces the existing rooms after the organizer chooses to", async () => {
    const { user, onCopied } = renderDialog(termRooms("t1", ownRoom))
    await pickSource(user)
    await reviewCopy(user)
    await user.click(screen.getByRole("radio", { name: "Replace the existing rooms" }))
    expect(screen.getByText("Replace the existing rooms?")).toBeInTheDocument()
    expect(
      screen.getByText(/The existing rooms will be removed, including their extra beds/),
    ).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Replace rooms" }))
    expect(post).toHaveBeenCalledWith("organizer/events/e1/terms/t1/rooms/copy", {
      json: { sourceTermId: "t2", strategy: "REPLACE", includeExtraBeds: false },
    })
    expect(onCopied).toHaveBeenCalled()
  })

  it("warns that a replace unpublishes a published room assignment, only when it is published (#935)", async () => {
    const unpublishWarning = /The room assignment will be unpublished/
    const { user } = renderDialog({ ...termRooms("t1", ownRoom), roomsPublished: true })
    await pickSource(user)
    await reviewCopy(user)
    expect(screen.queryByText(unpublishWarning)).not.toBeInTheDocument()
    await user.click(screen.getByRole("radio", { name: "Replace the existing rooms" }))
    expect(screen.getByText(unpublishWarning)).toBeInTheDocument()
  })

  it("says nothing about the publication when the room assignment is not published", async () => {
    const { user } = renderDialog(termRooms("t1", ownRoom))
    await pickSource(user)
    await reviewCopy(user)
    await user.click(screen.getByRole("radio", { name: "Replace the existing rooms" }))
    expect(screen.queryByText(/The room assignment will be unpublished/)).not.toBeInTheDocument()
  })

  it("warns about names that already exist in the target before an add, and not for a replace", async () => {
    const { user } = renderDialog(
      termRooms("t1", [
        { id: "o", name: "a", capacity: 3, extraBeds: 0, beds: 3, gender: "MALE" as const },
      ]),
    )
    await pickSource(user)
    await reviewCopy(user)
    expect(screen.getByRole("button", { name: "Add 2 rooms" })).toBeDisabled()
    expect(screen.getByText(/already has rooms named A\./)).toBeInTheDocument()
    await user.click(screen.getByRole("radio", { name: "Replace the existing rooms" }))
    expect(screen.queryByText(/already has rooms named/)).not.toBeInTheDocument()
  })

  it("shows no warning when the names differ", async () => {
    const { user } = renderDialog(termRooms("t1", ownRoom))
    await pickSource(user)
    await reviewCopy(user)
    expect(screen.queryByText(/already has rooms named/)).not.toBeInTheDocument()
  })

  describe("extra beds are optional", () => {
    // Source: 10 own beds + 2 extra beds (capacity.total 12). Target: one room with 3 own beds + 2 extra beds.
    const withExtras = [
      { id: "a", name: "A", capacity: 4, extraBeds: 2, beds: 6, gender: "FEMALE" as const },
      { id: "b", name: "B", capacity: 6, extraBeds: 0, beds: 6, gender: "MALE" as const },
    ]
    const ownRoomWithExtras = {
      id: "o",
      name: "Own",
      capacity: 3,
      extraBeds: 2,
      beds: 5,
      gender: "MALE" as const,
    }

    it("omits extra beds by default and includes them on request in an empty term", async () => {
      const { user } = renderDialog(termRooms("t1", []), withExtras)
      await pickSource(user)
      const checkbox = screen.getByRole("checkbox", { name: "Copy extra beds as well" })
      expect(checkbox).not.toBeChecked()
      expect(screen.getByText("Rooms: 2 · Beds: 10")).toBeInTheDocument()
      expect(screen.queryByText("Will be copied")).not.toBeInTheDocument()
      expect(screen.queryByText(/Of which extra beds/)).not.toBeInTheDocument()

      await user.click(checkbox)
      expect(screen.getByText(/Rooms: 2 · Beds: 12/)).toBeInTheDocument()
      expect(screen.getByText("Of which extra beds: 2")).toBeInTheDocument()
      expect(post).not.toHaveBeenCalled()
      await reviewCopy(user)
      expect(screen.getByText("Room name, capacity, extra beds and gender")).toBeInTheDocument()
      await user.click(screen.getByRole("button", { name: "Copy rooms" }))
      expect(post).toHaveBeenCalledWith("organizer/events/e1/terms/t1/rooms/copy", {
        json: { sourceTermId: "t2", strategy: "ADD", includeExtraBeds: true },
      })
    })

    it("includes the target's physical beds in individual rooms and updates the total on toggle", async () => {
      const target = termRooms("t1", [{ ...ownRoomWithExtras, individual: true }])
      const { user } = renderDialog(
        { ...target, capacity: { FEMALE: 0, MALE: 0, total: 0, individualBeds: 0 } },
        withExtras,
      )
      await pickSource(user)
      await reviewCopy(user)
      expect(
        screen.getByText(/After copying · Rooms: 3 · Beds: 15 \(extra beds: 2\)/),
      ).toBeInTheDocument()

      await user.click(screen.getByRole("button", { name: "Back" }))
      await user.click(screen.getByRole("checkbox", { name: "Copy extra beds as well" }))
      await reviewCopy(user)
      expect(
        screen.getByText(/After copying · Rooms: 3 · Beds: 17 \(extra beds: 4\)/),
      ).toBeInTheDocument()
      await user.click(screen.getByRole("button", { name: "Add 2 rooms" }))
      expect(post).toHaveBeenCalledWith("organizer/events/e1/terms/t1/rooms/copy", {
        json: { sourceTermId: "t2", strategy: "ADD", includeExtraBeds: true },
      })
    })

    it("drops the target beds when replacing and updates the total on toggle", async () => {
      const { user } = renderDialog(termRooms("t1", [ownRoomWithExtras]), withExtras)
      await pickSource(user)
      await reviewCopy(user)
      await user.click(screen.getByRole("radio", { name: "Replace the existing rooms" }))
      expect(screen.getByText(/After the copy · Rooms: 2 · Beds: 10\./)).toBeInTheDocument()
      await user.click(screen.getByRole("button", { name: "Back" }))
      await user.click(screen.getByRole("checkbox", { name: "Copy extra beds as well" }))
      await reviewCopy(user)
      expect(
        screen.getByText(/After the copy · Rooms: 2 · Beds: 12 \(extra beds: 2\)/),
      ).toBeInTheDocument()
      await user.click(screen.getByRole("button", { name: "Back" }))
      const checkbox = screen.getByRole("checkbox", { name: "Copy extra beds as well" })
      expect(checkbox).toBeChecked()
      await user.click(checkbox)
      await reviewCopy(user)
      expect(screen.getByText(/After the copy · Rooms: 2 · Beds: 10\./)).toBeInTheDocument()
    })

    it("does not mention the gender when the rooms are shared", async () => {
      const { user } = renderDialog({ ...termRooms("t1", []), roomMode: "SHARED" }, withExtras)
      await user.click(screen.getByRole("combobox", { name: "Source term" }))
      await user.click(screen.getByRole("option", { name: /Week 3 · shared rooms/ }))
      await screen.findByRole("checkbox", { name: "Copy extra beds as well" })
      await reviewCopy(user)
      expect(screen.getByText("Room name and capacity")).toBeInTheDocument()
      await user.click(screen.getByRole("button", { name: "Back" }))
      await user.click(screen.getByRole("checkbox", { name: "Copy extra beds as well" }))
      await reviewCopy(user)
      expect(screen.getByText("Room name, capacity and extra beds")).toBeInTheDocument()
    })

    it("keeps the name collision warning for an add and the 360 px layout stacks the summary", async () => {
      window.innerWidth = 360
      const { user } = renderDialog(
        termRooms("t1", [
          { id: "o", name: "a", capacity: 3, extraBeds: 2, beds: 5, gender: "MALE" as const },
        ]),
        withExtras,
      )
      await pickSource(user)
      // Below `sm` the source / target summary is one column (the `sm:grid-cols-2` class only applies from 640 px).
      const summary = screen.getByText("Copied source").closest("dl")
      expect(summary).toHaveClass("grid", "sm:grid-cols-2")
      expect(summary).not.toHaveClass("grid-cols-2")
      await reviewCopy(user)
      expect(screen.getByRole("button", { name: "Add 2 rooms" })).toBeDisabled()
    })
  })
})
