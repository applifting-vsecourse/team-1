import { computeRoomBeds } from "@/modules/applications/domain/capacity"

export type RoomForRemoval = {
  id: string
  name: string
  isLocked: boolean
  assignmentCount: number
  capacity: number
  extraBeds: number
}

type SkippedRoom = { id: string; name: string; reason: "OCCUPIED" | "LOCKED" }

export type RoomRemovalResult = {
  deletedCount: number
  deletedBeds: number
  skipped: SkippedRoom[]
}

export function planRoomRemoval(rooms: RoomForRemoval[], confirmedLockedRoomIds: string[]) {
  const confirmed = new Set(confirmedLockedRoomIds)
  const deletable: string[] = []
  const skipped: SkippedRoom[] = []
  let deletedBeds = 0
  for (const { id, name, assignmentCount, isLocked, ...beds } of rooms) {
    if (assignmentCount > 0) {
      skipped.push({ id, name, reason: "OCCUPIED" })
    } else if (isLocked && !confirmed.has(id)) {
      skipped.push({ id, name, reason: "LOCKED" })
    } else {
      deletable.push(id)
      deletedBeds += computeRoomBeds(beds)
    }
  }
  return { deletable, deletedBeds, skipped }
}
