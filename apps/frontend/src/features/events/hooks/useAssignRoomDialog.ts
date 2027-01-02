import { useState } from "react"
import { useQuery } from "@tanstack/react-query"

import {
  roomMoveOptionsQuery,
  type AssignmentOtherTerm,
  type AssignmentParticipant,
  type AssignmentRoom,
} from "@/features/events/api/room-assignments"
import {
  useSaveRoomSelection,
  type RoomSelectionResult,
} from "@/features/events/hooks/useSaveRoomSelection"
import { freeBedCount } from "@/features/events/lib/room-assignment-labels"
import {
  isMoveOfferCheckedByDefault,
  otherTermOffers,
} from "@/features/events/lib/room-assignment-terms"

export type AssignTarget = Pick<
  AssignmentParticipant,
  "applicationTermId" | "gender" | "status"
> & {
  name: string
  currentRoomId: string | null
  isLockConfirmed?: boolean
  alsoInTerms: AssignmentOtherTerm[]
}

export function useAssignRoomDialog({
  eventId,
  termId,
  rooms,
  target,
  onDone,
}: {
  eventId: string
  termId: string
  rooms: AssignmentRoom[]
  target: AssignTarget
  onDone: (result: RoomSelectionResult) => void
}) {
  const isMove = target.currentRoomId !== null
  const options = useQuery({
    ...roomMoveOptionsQuery(eventId, termId, target.applicationTermId),
    enabled: isMove,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
  const alsoInTerms = isMove ? (options.data ?? []) : target.alsoInTerms
  const [roomId, setRoomId] = useState("")
  const [toggles, setToggles] = useState<Record<string, boolean>>({})
  const selected = rooms.find((room) => room.id === roomId)
  const current = rooms.find((room) => room.id === target.currentRoomId)
  const isSelectedFull = selected !== undefined && freeBedCount(selected) === 0
  const offers =
    selected && (isMove || !isSelectedFull) ? otherTermOffers(alsoInTerms, selected.name) : []
  const checked = offers.filter(
    (offer) =>
      offer.state !== "missing" &&
      (toggles[offer.other.termId] ??
        (isMove
          ? isMoveOfferCheckedByDefault(offer, current?.name ?? "")
          : offer.state === "free")),
  )
  const change = useSaveRoomSelection({
    eventId,
    termId,
    applicationTermId: target.applicationTermId,
    name: target.name,
    room: selected,
    sourceRoom: current,
    moveSourceRoomId: target.currentRoomId ?? undefined,
    isMove,
    isLockConfirmed: target.isLockConfirmed,
    isExtraBedConfirmed: false,
    checked,
    onDone,
  })
  return {
    ...change,
    isMove,
    options,
    alsoInTerms,
    current,
    selected,
    isSelectedFull,
    isExtraBedNeeded: checked.some(({ state }) => state === "full"),
    offers,
    checked,
    selectRoom: (id: string) => {
      if (change.mutation.isPending) return
      if (change.mutation.isError) change.mutation.reset()
      setRoomId(id)
      setToggles({})
    },
    toggleTerm: (id: string, isChecked: boolean) => {
      if (change.mutation.isPending) return
      if (change.mutation.isError) change.mutation.reset()
      setToggles((previous) => ({ ...previous, [id]: isChecked }))
    },
  }
}
