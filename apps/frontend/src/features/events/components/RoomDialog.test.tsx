import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { formatDateRange } from "@/lib/date"

import type { TermRooms } from "@/features/events/api/rooms"
import { RoomDialog } from "@/features/events/components/RoomDialog"

// Radix's radio group measures things jsdom doesn't have.
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe = vi.fn()
    unobserve = vi.fn()
    disconnect = vi.fn()
  },
)

const { apiErrorCode, post, put } = vi.hoisted(() => ({
  apiErrorCode: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
}))
vi.mock("@/lib/api-client", () => ({ api: { post, put }, apiErrorCode }))

const event: TermRooms = {
  eventId: "e1",
  eventName: "Summer camp",
  organizationName: "Camp",
  termId: "t1",
  termName: "Week 1",
  startsOn: "2027-07-19",
  endsOn: "2027-07-25",
  roomMode: "GENDERED",
  roomsPublished: false,
  rooms: [],
  capacity: { FEMALE: 0, MALE: 0, total: 0 },
}
const renderDialog = (data = event, room?: TermRooms["rooms"][number]) => {
  const onClose = vi.fn()
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RoomDialog
        term={data}
        room={room}
        onClose={onClose}
        onSaved={() => Promise.resolve()}
        onDelete={vi.fn()}
      />
    </QueryClientProvider>,
  )
  return { onClose, user: userEvent.setup() }
}

describe("room form", () => {
  beforeEach(() => {
    apiErrorCode.mockReset()
    post.mockReset()
    put.mockReset()
  })

  it("omits the term heading from both add-room forms", async () => {
    const { user } = renderDialog()
    const termDates = formatDateRange(event.startsOn, event.endsOn, { shouldShowYear: true })
    expect(screen.queryByText(event.termName ?? "")).not.toBeInTheDocument()
    expect(screen.queryByText(termDates)).not.toBeInTheDocument()
    await user.click(screen.getByRole("radio", { name: "Multiple rooms at once" }))
    expect(screen.queryByText(event.termName ?? "")).not.toBeInTheDocument()
    expect(screen.queryByText(termDates)).not.toBeInTheDocument()
  })

  it("omits the term heading from the edit form", () => {
    renderDialog(event, {
      id: "r1",
      name: "Modrá",
      capacity: 4,
      extraBeds: 0,
      beds: 4,
      gender: "FEMALE",
      individual: false,
      isLocked: false,
    })
    const termDates = formatDateRange(event.startsOn, event.endsOn, { shouldShowYear: true })
    expect(screen.getByRole("dialog", { name: "Edit room" })).not.toHaveTextContent(termDates)
  })

  it("changes the form value using the room stepper and respects the minimum", async () => {
    const { user } = renderDialog()
    const down = screen.getByRole("button", { name: "Decrease bed count" })
    const up = screen.getByRole("button", { name: "Increase bed count" })
    expect(down).toBeDisabled()
    await user.click(up)
    expect(screen.getByLabelText("Capacity *")).toHaveValue(1)
    expect(down).toBeDisabled()
    await user.click(up)
    expect(down).toBeEnabled()
    await user.click(down)
    expect(screen.getByLabelText("Capacity *")).toHaveValue(1)
    expect(post).not.toHaveBeenCalled()
  })

  it("keeps invalid capacity in the form and focuses it without sending", async () => {
    const { user } = renderDialog()
    await user.type(screen.getByLabelText("Room name *"), "12")
    await user.type(screen.getByLabelText("Capacity *"), "0")
    await user.click(screen.getByRole("button", { name: "Add room" }))
    expect(await screen.findByText("Enter a whole number of at least 1.")).toBeInTheDocument()
    expect(screen.getByLabelText("Capacity *")).toHaveValue(0)
    expect(screen.getByLabelText("Capacity *")).toHaveFocus()
    expect(post).not.toHaveBeenCalled()
  })

  it("shows a known duplicate name and invalid capacity on the same submit", async () => {
    const { user } = renderDialog({
      ...event,
      rooms: [
        {
          id: "r1",
          name: "Modrá",
          capacity: 4,
          extraBeds: 0,
          beds: 4,
          gender: "FEMALE",
          individual: false,
          isLocked: false,
        },
      ],
    })
    await user.type(screen.getByLabelText("Room name *"), " modrá ")
    await user.type(screen.getByLabelText("Capacity *"), "0")
    await user.click(screen.getByRole("button", { name: "Add room" }))

    expect(
      await screen.findByText("A room with this name already exists in the term."),
    ).toBeVisible()
    expect(screen.getByText("Enter a whole number of at least 1.")).toBeVisible()
    expect(post).not.toHaveBeenCalled()
  })

  it("saves changes without treating the edited room's current name as a duplicate", async () => {
    put.mockResolvedValueOnce(undefined)
    const room: TermRooms["rooms"][number] = {
      id: "r1",
      name: "Modrá",
      capacity: 4,
      extraBeds: 0,
      beds: 4,
      gender: "FEMALE",
      isLocked: false,
    }
    const { user, onClose } = renderDialog({ ...event, rooms: [room] }, room)
    await user.click(screen.getByRole("button", { name: "Increase bed count" }))
    await user.click(screen.getByRole("button", { name: "Save changes" }))

    await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
    expect(put).toHaveBeenCalledWith("organizer/events/e1/terms/t1/rooms/r1", {
      json: { name: "Modrá", capacity: 5, gender: "FEMALE", individual: false },
    })
  })

  it("omits field hints when adding one room and still shows a duplicate-name error", async () => {
    const duplicate = new Error("Duplicate room")
    post.mockRejectedValueOnce(duplicate)
    apiErrorCode.mockImplementation((error) =>
      error === duplicate ? "ROOM_NAME_TAKEN" : undefined,
    )
    const { user, onClose } = renderDialog()
    expect(
      screen.queryByText("A unique name within the term, for example 12."),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByText("At least 1 bed. Capacity is calculated from rooms."),
    ).not.toBeInTheDocument()
    expect(screen.queryByText("Women's or Men's.")).not.toBeInTheDocument()
    await user.type(screen.getByLabelText("Room name *"), "12")
    await user.type(screen.getByLabelText("Capacity *"), "4")
    await user.click(screen.getByRole("button", { name: "Add room" }))
    expect(
      await screen.findByText("A room with this name already exists in the term."),
    ).toBeVisible()
    expect(onClose).not.toHaveBeenCalled()
  })

  it("opens help without changing the individual room checkbox or submitting", async () => {
    const { user } = renderDialog()
    const checkbox = screen.getByRole("checkbox", { name: "Individual (mixed) room" })
    expect(
      screen.queryByText(
        "You can assign confirmed participants to this room regardless of gender.",
      ),
    ).not.toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "About individual rooms" }))
    expect(await screen.findByRole("tooltip")).toHaveTextContent(
      "You can assign confirmed participants to this room regardless of gender.",
    )
    expect(checkbox).not.toBeChecked()
    expect(post).not.toHaveBeenCalled()
  })

  it("saves a shared room without a gender and closes after success", async () => {
    post.mockResolvedValue(undefined)
    const { user, onClose } = renderDialog({ ...event, roomMode: "SHARED" })
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument()
    await user.type(screen.getByLabelText("Room name *"), " 12 ")
    await user.type(screen.getByLabelText("Capacity *"), "100")
    await user.click(screen.getByRole("button", { name: "Add room" }))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(post).toHaveBeenCalledWith("organizer/events/e1/terms/t1/rooms", {
      json: { name: "12", capacity: 100, gender: null, individual: false },
    })
  })

  it("saves an individual room without a gender and hides the gender while it is on", async () => {
    post.mockResolvedValue(undefined)
    const { user, onClose } = renderDialog()
    expect(screen.getByRole("combobox")).toBeInTheDocument()
    await user.type(screen.getByLabelText("Room name *"), "Family")
    await user.type(screen.getByLabelText("Capacity *"), "4")
    await user.click(screen.getByRole("checkbox", { name: "Individual (mixed) room" }))
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Add room" }))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(post).toHaveBeenCalledWith("organizer/events/e1/terms/t1/rooms", {
      json: { name: "Family", capacity: 4, gender: null, individual: true },
    })
  })

  it("clears the flag of an individual room and sends a gender again", async () => {
    put.mockResolvedValue(undefined)
    const room = {
      id: "r1",
      name: "Family",
      capacity: 4,
      extraBeds: 0,
      beds: 4,
      gender: null,
      individual: true,
    }
    const { user, onClose } = renderDialog(event, room)
    const checkbox = screen.getByRole("checkbox", { name: "Individual (mixed) room" })
    expect(checkbox).toBeChecked()
    await user.click(checkbox)
    await user.click(screen.getByRole("button", { name: "Save changes" }))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(put).toHaveBeenCalledWith("organizer/events/e1/terms/t1/rooms/r1", {
      json: { name: "Family", capacity: 4, gender: "FEMALE", individual: false },
    })
  })

  it("does not offer the individual room in a term with shared rooms", () => {
    renderDialog({ ...event, roomMode: "SHARED" })
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument()
  })

  it("keeps entered data on an API error and allows retry", async () => {
    put.mockRejectedValueOnce(new Error("Connection failed")).mockResolvedValueOnce(undefined)
    const room = {
      id: "r1",
      name: "12",
      capacity: 5,
      extraBeds: 0,
      beds: 5,
      gender: "FEMALE" as const,
    }
    const { user, onClose } = renderDialog(event, room)
    await user.clear(screen.getByLabelText("Capacity *"))
    await user.type(screen.getByLabelText("Capacity *"), "21")
    await user.click(screen.getByRole("button", { name: "Save changes" }))
    expect(await screen.findByText("Connection failed")).toBeInTheDocument()
    expect(screen.getByLabelText("Capacity *")).toHaveValue(21)
    expect(onClose).not.toHaveBeenCalled()
    await user.click(screen.getByRole("button", { name: "Save changes" }))
    await waitFor(() => expect(onClose).toHaveBeenCalled())
  })

  it("blocks duplicate submissions while the request is pending", async () => {
    let finish: (() => void) | undefined
    post.mockReturnValue(
      new Promise<void>((resolve) => {
        finish = resolve
      }),
    )
    const { user } = renderDialog()
    await user.type(screen.getByLabelText("Room name *"), "12")
    await user.type(screen.getByLabelText("Capacity *"), "100")
    const button = screen.getByRole("button", { name: "Add room" })
    await user.click(button)
    expect(button).toBeDisabled()
    await user.click(button)
    expect(post).toHaveBeenCalledTimes(1)
    finish?.()
    await waitFor(() => expect(button).not.toBeDisabled())
  })
})
