import { useState } from "react"

import type { ExtraBedRequest } from "@/features/events/components/ExtraBedConfirmDialog/ExtraBedConfirmDialog"
import {
  useSaveRoomSelection,
  type RoomSelectionResult,
} from "@/features/events/hooks/useSaveRoomSelection"
import { freeBedCount } from "@/features/events/lib/room-assignment-labels"
import { otherTermOffers, type OtherTermOffer } from "@/features/events/lib/room-assignment-terms"

export type ExtraBedConfirmDialogProps = {
  eventId: string
  term: { termId: string; startsOn: string; endsOn: string }
  request: ExtraBedRequest
  onClose: () => void
  onDone: (result: RoomSelectionResult) => void
}

export function useExtraBedSelection({
  eventId,
  term,
  request,
  onClose,
  onDone,
}: ExtraBedConfirmDialogProps) {
  const { room, name } = request
  const offers = otherTermOffers(request.alsoInTerms, room.name)
  const hasTerms = request.moveSourceRoomId
    ? offers.some(({ match }) => match !== null)
    : offers.length > 0
  // What the organizer ticked or unticked by hand; everything else follows the carried choice.
  const [toggles, setToggles] = useState<Record<string, boolean>>({})
  const isOn = ({ other, state }: OtherTermOffer): boolean =>
    state !== "missing" &&
    (toggles[other.termId] ?? request.checkedTermIds?.includes(other.termId) ?? true)
  const checked = offers.filter(isOn)
  const isFullHere = freeBedCount(room) === 0
  const selection = useSaveRoomSelection({
    eventId,
    termId: term.termId,
    applicationTermId: request.applicationTermId,
    name,
    room,
    sourceRoom: request.sourceRoom,
    moveSourceRoomId: request.moveSourceRoomId,
    isMove: request.isMove,
    isLockConfirmed: request.isLockConfirmed,
    isExtraBedConfirmed: !request.moveSourceRoomId || isFullHere,
    checked,
    onDone: (result) => {
      onDone(result)
      onClose()
    },
  })
  const isBedAdded = isFullHere || checked.some(({ state }) => state === "full")
  const toggleTerm = (id: string, isChecked: boolean) =>
    setToggles((current) => ({ ...current, [id]: isChecked }))

  return { ...selection, hasTerms, offers, isFullHere, isBedAdded, isOn, toggleTerm }
}
