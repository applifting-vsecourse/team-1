import { act, renderHook } from "@testing-library/react"
import { expect, it } from "vitest"

import type { AssignmentRoom } from "@/features/events/api/room-assignments"

import { useRoomGroupActions } from "./useRoomGroupActions"

const room: AssignmentRoom = {
  id: "blue",
  name: "Blue",
  gender: null,
  capacity: 2,
  beds: 2,
  extraBeds: 0,
  participants: [
    {
      applicationTermId: "stay",
      applicationId: "application",
      firstName: "Eva",
      lastName: "Test",
      birthYear: 2011,
      gender: "FEMALE",
      individualAccommodation: false,
      accommodationRequest: null,
      status: "CONFIRMED",
      wishes: [],
    },
  ],
}

it("only offers occupied rooms when group assignment is available", () => {
  const rooms = [room, { ...room, id: "empty", participants: [] }]
  const { result, rerender } = renderHook(
    (isAvailable) => useRoomGroupActions({ rooms, termId: "first", isAvailable }),
    { initialProps: false },
  )
  expect(result.current.canAssignGroup(room.id)).toBe(false)
  rerender(true)
  expect(result.current.canAssignGroup(room.id)).toBe(true)
  expect(result.current.canAssignGroup("empty")).toBe(false)
  expect(result.current.canAssignGroup("missing")).toBe(false)
})

it("resolves the selected room from fresh data only in the source term", () => {
  const { result, rerender } = renderHook(
    ({ termId, rooms }) => useRoomGroupActions({ termId, rooms, isAvailable: true }),
    { initialProps: { termId: "first", rooms: [room] } },
  )
  act(() => result.current.openGroup(room.id))
  expect(result.current.groupSource).toBe(room)
  const updated = { ...room, name: "Green" }
  rerender({ termId: "first", rooms: [updated] })
  expect(result.current.groupSource).toBe(updated)
  rerender({ termId: "second", rooms: [updated] })
  expect(result.current.groupSource).toBeUndefined()
  rerender({ termId: "first", rooms: [updated] })
  act(() => result.current.closeGroup())
  expect(result.current.groupSource).toBeUndefined()
})
