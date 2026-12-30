import { formatDateRange } from "@/lib/date"

import type {
  AssignmentOtherTerm,
  RoomMove,
  RoomMoveOption,
} from "@/features/events/api/room-assignments"
import { sameRoomName } from "@/features/events/components/room-assignment-labels"

export const termLine = (term: { startsOn: string; endsOn: string }): string =>
  formatDateRange(term.startsOn, term.endsOn, { shouldShowYear: true })

/** "a", "a and b", "a, b and c": the separator word comes from the caller (it is translated). */
export const joinList = (items: string[], and: string): string =>
  items.length < 2 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} ${and} ${items.at(-1)}`

type OtherTermRoom = AssignmentOtherTerm["rooms"][number]
type LockableRoom = Pick<OtherTermRoom, "id" | "name" | "isLocked">

export type OtherTermOffer = {
  other: AssignmentOtherTerm
  currentAssignment: RoomMoveOption["currentAssignment"]
  state: "free" | "full" | "missing"
  match: OtherTermRoom | null
  lockedRooms: LockableRoom[]
}

export function otherTermOffers(
  alsoInTerms: readonly (AssignmentOtherTerm | RoomMoveOption)[],
  roomName: string,
): OtherTermOffer[] {
  return alsoInTerms.flatMap((other) => {
    const currentAssignment = "currentAssignment" in other ? other.currentAssignment : null
    const match = other.rooms.find((room) => sameRoomName(room.name, roomName)) ?? null
    if (match && currentAssignment?.room.id === match.id) return []
    const lockedRooms = [currentAssignment?.room, match].filter(
      (room): room is NonNullable<typeof room> => room?.isLocked === true,
    )
    return [
      {
        other,
        currentAssignment,
        match,
        lockedRooms,
        state: !match ? "missing" : match.freeBeds > 0 ? "free" : "full",
      },
    ]
  })
}

export const singleLockedRoom = (offer: OtherTermOffer): LockableRoom | undefined =>
  offer.lockedRooms.length === 1 && !offer.currentAssignment?.isLocked
    ? offer.lockedRooms[0]
    : undefined

export const hasOfferLock = (offer: OtherTermOffer): boolean =>
  offer.lockedRooms.length > 0 || offer.currentAssignment?.isLocked === true

export const isMoveOfferCheckedByDefault = (offer: OtherTermOffer, sourceName: string): boolean =>
  offer.state === "free" &&
  !hasOfferLock(offer) &&
  (!offer.currentAssignment || sameRoomName(offer.currentAssignment.room.name, sourceName))

export function toRoomMove(sourceRoomId: string, offers: OtherTermOffer[]): RoomMove {
  return {
    sourceRoomId,
    otherTerms: offers.flatMap(({ other, currentAssignment, state, match }) =>
      match
        ? [
            {
              termId: other.termId,
              sourceRoomId: currentAssignment?.room.id ?? null,
              destinationRoomId: match.id,
              confirmExtraBed: state === "full",
              confirmLocked: currentAssignment?.isLocked === true,
            },
          ]
        : [],
    ),
  }
}
