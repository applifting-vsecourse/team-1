import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { expect, it, vi } from "vitest"

import type { RoomGroupOptions } from "@/features/events/api/room-assignments"
import { RoomGroupDialog } from "@/features/events/components/RoomGroupDialog"

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock("@/lib/api-client", () => ({ api: { get, post } }))

const applicants = ["Jana", "Eva", "Petra"].map((firstName) => ({
  applicationId: firstName,
  firstName,
  lastName: "Test",
}))
const dates = { startsOn: "2027-07-12", endsOn: "2027-07-18" }

function group(
  name: string,
  room: RoomGroupOptions["terms"][number]["room"],
  hasCurrentRoom = false,
) {
  return {
    ...dates,
    name,
    termId: name,
    room,
    applications: applicants.map(({ applicationId }, index) => ({
      id: `${name}-${applicationId}`,
      applicationId,
      roomAssignment:
        index === 1 && hasCurrentRoom
          ? { room: { id: "another-room", name: "Room 14", isLocked: false }, isLocked: false }
          : null,
    })),
  }
}

it("offers only eligible defaults and confirms a locked room before adding beds in one request", async () => {
  get.mockReturnValue({
    json: () =>
      Promise.resolve({
        participants: applicants,
        terms: [
          group("Free", { id: "free-room", name: "Room 12", freeBeds: 1, isLocked: false }),
          group("Full", { id: "full-room", name: "Room 12", freeBeds: 0, isLocked: false }, true),
          group("Missing", null),
          group("Locked", { id: "locked-room", name: "Room 12", freeBeds: 2, isLocked: true }),
        ],
      }),
  })
  const onClose = vi.fn()
  const user = userEvent.setup()
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RoomGroupDialog
        eventId="event"
        termId="source-term"
        roomId="source-room"
        sourceTerm={dates}
        roomName="Room 12"
        roomSummary="Room 12 · 3 / 4"
        onClose={onClose}
        onCloseAutoFocus={vi.fn()}
      />
    </QueryClientProvider>,
  )
  const free = within(await screen.findByRole("group", { name: /Free/ }))
  const full = within(screen.getByRole("group", { name: /Full/ }))
  const locked = within(screen.getByRole("group", { name: /Locked/ }))
  const missing = within(screen.getByRole("group", { name: /Missing/ }))
  expect(free.getByRole("checkbox", { name: "Jana Test" })).toBeChecked()
  expect(free.getByRole("checkbox", { name: "Eva Test" })).not.toBeChecked()
  const move = full.getByRole("checkbox", { name: "Eva Test" })
  expect(move).not.toBeChecked()
  expect(move).toHaveAccessibleDescription("Current room: Room 14 · select to move")
  expect(missing.getByRole("checkbox", { name: "Eva Test" })).toBeDisabled()
  expect(missing.getByText(/There is no room with the same name/)).toBeVisible()
  const addToLocked = locked.getByRole("checkbox", { name: "Jana Test" })
  expect(addToLocked).not.toBeChecked()

  await user.click(move)
  await user.click(addToLocked)
  await user.click(screen.getByRole("button", { name: "Continue" }))
  expect(await screen.findByRole("heading", { name: "Room 12 is locked" })).toBeVisible()
  expect(post).not.toHaveBeenCalled()
  await user.click(screen.getByRole("button", { name: "Assign" }))
  expect(await screen.findByText(/Extra beds to add/)).toBeVisible()
  expect(post).not.toHaveBeenCalled()
  await user.click(screen.getByRole("button", { name: "Assign as an extra bed" }))
  await waitFor(() => expect(onClose).toHaveBeenCalledOnce())
  expect(post).toHaveBeenCalledExactlyOnceWith(
    "organizer/events/event/terms/source-term/room-assignments/rooms/source-room/group-assignment",
    {
      json: {
        confirmedRoomIds: ["locked-room"],
        destinations: [
          {
            termId: "Free",
            roomId: "free-room",
            extraBeds: 0,
            placements: [
              { applicationTermId: "Free-Jana", sourceRoomId: null, confirmLocked: false },
            ],
          },
          {
            termId: "Full",
            roomId: "full-room",
            extraBeds: 1,
            placements: [
              { applicationTermId: "Full-Eva", sourceRoomId: "another-room", confirmLocked: false },
            ],
          },
          {
            termId: "Locked",
            roomId: "locked-room",
            extraBeds: 0,
            placements: [
              { applicationTermId: "Locked-Jana", sourceRoomId: null, confirmLocked: false },
            ],
          },
        ],
      },
    },
  )
})
