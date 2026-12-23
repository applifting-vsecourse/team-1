import { MAX_TERM_NUMBER } from "@/modules/applications/domain/variable-symbol"
import { EventTerm, NewTermInput } from "./event-term"
import { Room, RoomMode } from "./rooms"

export type NumberedTermInput = NewTermInput & { number: number }

export type TermRoomSetup = {
  roomMode: RoomMode
  rooms: Pick<Room, "name" | "capacity" | "gender" | "individual" | "extraBeds">[]
}

type TermStatus = Pick<EventTerm, "cancelledAt">
export type TermDuplicationSource = TermRoomSetup & TermStatus
export type TermSelectionError = "FORBIDDEN" | "TERM_CANCELLED"

/** A batch can use the remaining numbers only if every term fits. */
export function firstNewTermNumber(lastNumber: number, count: number): number | null {
  return lastNumber + count <= MAX_TERM_NUMBER ? lastNumber + 1 : null
}

export function planTermDuplication(
  source: TermDuplicationSource | null,
  includeExtraBeds: boolean,
): { roomSetup: TermRoomSetup } | { error: TermSelectionError } {
  if (!source) return { error: "FORBIDDEN" }
  if (source.cancelledAt) return { error: "TERM_CANCELLED" }
  return {
    roomSetup: {
      roomMode: source.roomMode,
      rooms: source.rooms.map((room) => ({
        ...room,
        extraBeds: includeExtraBeds ? room.extraBeds : 0,
      })),
    },
  }
}

export function priceSelectionError(
  terms: TermStatus[],
  requestedCount: number,
): TermSelectionError | null {
  if (terms.length !== requestedCount) return "FORBIDDEN"
  return terms.some((term) => term.cancelledAt) ? "TERM_CANCELLED" : null
}
