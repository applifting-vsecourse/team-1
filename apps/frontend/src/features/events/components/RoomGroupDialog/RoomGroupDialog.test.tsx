import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, expect, it, vi } from "vitest"

import type { RoomGroupOptions } from "@/features/events/api/room-assignments"
import { RoomGroupDialog } from "@/features/events/components/RoomGroupDialog/RoomGroupDialog"

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/api-client")>()),
  api: { get, post },
}))

beforeEach(() => {
  get.mockReset()
  post.mockReset()
})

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
  expect(missing.getByRole("checkbox")).toBeDisabled()
  expect(screen.queryByRole("checkbox", { name: "Jana Test" })).toBeNull()
  expect(screen.getByRole("status")).toHaveTextContent("Selected terms: 1")
  await user.click(full.getByText(/· Full/))
  expect(full.getByRole("checkbox")).toBeChecked()
  await user.click(locked.getByRole("checkbox"))
  await user.dblClick(screen.getByRole("button", { name: "Continue" }))
  expect(post).not.toHaveBeenCalled()
  expect(screen.getByRole("status")).toHaveTextContent("Assignments: 1 · Terms: 1")
  expect(free.getByRole("checkbox", { name: "Jana Test" })).toBeChecked()
  expect(free.getByRole("checkbox", { name: "Eva Test" })).not.toBeChecked()
  const move = full.getByRole("checkbox", { name: "Eva Test" })
  expect(move).not.toBeChecked()
  expect(move).toHaveAccessibleDescription("Current room: Room 14 · select to move")

  const addToLocked = locked.getByRole("checkbox", { name: "Jana Test" })
  expect(addToLocked).not.toBeChecked()

  await user.click(move)
  await user.click(screen.getByRole("button", { name: "Back" }))
  expect(full.getByRole("checkbox")).toBeChecked()
  await user.click(full.getByRole("checkbox"))
  await user.click(screen.getByRole("button", { name: "Continue" }))
  expect(screen.queryByRole("group", { name: /Full/ })).toBeNull()
  expect(screen.getByRole("status")).toHaveTextContent("Assignments: 1 · Terms: 1")
  await user.click(screen.getByRole("button", { name: "Back" }))
  await user.click(within(screen.getByRole("group", { name: /Full/ })).getByRole("checkbox"))
  await user.click(screen.getByRole("button", { name: "Continue" }))
  expect(
    within(screen.getByRole("group", { name: /Full/ })).getByRole("checkbox", { name: "Eva Test" }),
  ).toBeChecked()
  await user.click(locked.getByRole("checkbox", { name: "Jana Test" }))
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

it("clears a failed save when changing the terms and accepts a fresh click", async () => {
  const room = { id: "room-12", name: "Room 12", freeBeds: 1, isLocked: false }
  get.mockReturnValue({
    json: () => Promise.resolve({ participants: applicants, terms: [group("Other", room)] }),
  })
  const { promise, reject } = Promise.withResolvers<void>()
  post.mockReturnValueOnce(promise)
  const onClose = vi.fn()
  const user = userEvent.setup()
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RoomGroupDialog
        eventId="event"
        termId="source-term"
        roomId="source-room"
        roomName="Room 12"
        roomSummary="Room 12 · 3 / 4"
        onClose={onClose}
        onCloseAutoFocus={vi.fn()}
      />
    </QueryClientProvider>,
  )
  await user.dblClick(await screen.findByRole("button", { name: "Continue" }))
  expect(post).not.toHaveBeenCalled()
  await user.click(screen.getByRole("button", { name: "Assign" }))
  const jana = screen.getByRole("checkbox", { name: "Jana Test" })
  await user.click(jana)
  expect(jana).toBeChecked()
  expect(screen.getByRole("button", { name: "Assign" })).toBeDisabled()
  reject(new Error("Cannot save this choice"))
  expect(await screen.findByText(/Cannot save this choice/)).toBeVisible()
  await user.click(screen.getByRole("button", { name: "Back" }))
  await user.click(screen.getByText(/· Other/))
  expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled()
  await user.click(screen.getByText(/· Other/))
  await user.click(screen.getByRole("button", { name: "Continue" }))
  expect(screen.queryByText(/Cannot save this choice/)).toBeNull()
  expect(post).toHaveBeenCalledOnce()
})

it.each(["ROOM_FULL", "ROOM_MOVE_OUTDATED"])("reloads room options after %s", async (code) => {
  const room = { id: "room-12", name: "Room 12", freeBeds: 1, isLocked: false }
  const load = (freeBeds: number) => ({
    json: () =>
      Promise.resolve({ participants: applicants, terms: [group("Other", { ...room, freeBeds })] }),
  })
  get.mockReturnValueOnce(load(code === "ROOM_FULL" ? 0 : 1)).mockReturnValueOnce(load(2))
  const { HTTPError: KyError } = await import("ky")
  const request = new Request("https://example.test/rooms", { method: "POST" })
  const error = Object.assign(
    new KyError(new Response(null, { status: 409 }), request, {} as never),
    { code },
  )
  post.mockRejectedValueOnce(error)
  const onClose = vi.fn()
  const user = userEvent.setup()
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RoomGroupDialog
        eventId="event"
        termId="source-term"
        roomId="source-room"
        roomName="Room 12"
        roomSummary="Room 12 · 3 / 4"
        onClose={onClose}
        onCloseAutoFocus={vi.fn()}
      />
    </QueryClientProvider>,
  )
  const termChoice = await screen.findByRole("checkbox")
  if (termChoice.getAttribute("aria-checked") !== "true") await user.click(termChoice)
  await user.click(screen.getByRole("button", { name: "Continue" }))
  if (code === "ROOM_FULL") {
    await user.click(await screen.findByRole("checkbox", { name: "Jana Test" }))
    await user.click(screen.getByRole("button", { name: "Continue" }))
    await user.click(await screen.findByRole("button", { name: "Assign as an extra bed" }))
  } else {
    await user.click(await screen.findByRole("button", { name: "Assign" }))
  }
  await user.click(await screen.findByRole("button", { name: "Reload options" }))

  await user.click(await screen.findByRole("button", { name: "Continue" }))
  expect(await screen.findByRole("checkbox", { name: "Eva Test" })).toBeChecked()
  expect(get).toHaveBeenCalledTimes(2)
  expect(post).toHaveBeenCalledOnce()
  expect(onClose).not.toHaveBeenCalled()
  expect(screen.queryByRole("button", { name: "Reload options" })).toBeNull()
})
