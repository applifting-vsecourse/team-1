import { Room, RoomCopyStrategy, RoomMode } from "@/modules/events/domain/rooms"

type CopyableRoom = Pick<Room, "name" | "capacity" | "extraBeds" | "gender" | "individual">

export type RoomCopyTerm = { id: string; roomMode: RoomMode; rooms: CopyableRoom[] }
export type RoomCopyPlan = { replaceExisting: boolean; rooms: CopyableRoom[] }

export function planRoomCopy(
  target: RoomCopyTerm,
  source: RoomCopyTerm,
  strategy: RoomCopyStrategy,
  includeExtraBeds: boolean,
):
  | { kind: "INVALID_SOURCE" }
  | { kind: "NAME_COLLISION"; names: string[] }
  | ({ kind: "COPY" } & RoomCopyPlan) {
  if (source.id === target.id || source.roomMode !== target.roomMode || !source.rooms.length) {
    return { kind: "INVALID_SOURCE" }
  }
  const replaceExisting = strategy === "REPLACE"
  if (!replaceExisting) {
    const taken = new Set(target.rooms.map(({ name }) => name.toLowerCase()))
    const names = source.rooms
      .map(({ name }) => name)
      .filter((name) => taken.has(name.toLowerCase()))
    if (names.length) return { kind: "NAME_COLLISION", names }
  }
  return {
    kind: "COPY",
    replaceExisting,
    rooms: source.rooms.map((room) => ({
      ...room,
      extraBeds: includeExtraBeds ? room.extraBeds : 0,
    })),
  }
}
