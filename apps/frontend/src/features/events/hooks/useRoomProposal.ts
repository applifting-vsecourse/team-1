import { useCallback, useLayoutEffect, useRef, useState } from "react"
import { useIsMutating, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { organizerEventKeys } from "@/features/events/api/queryKeys"
import { proposeRooms, roomAssignmentsQueryOptions } from "@/features/events/api/room-assignments"
import { toDraft, type RoomDraft } from "@/features/events/components/room-proposal"

export function useRoomProposal(
  term: { eventId: string; termId: string },
  view: "assignment" | "overview",
  onDraftChange: (draft: RoomDraft | null) => void,
) {
  const client = useQueryClient()
  const query = useQuery(roomAssignmentsQueryOptions(term.eventId, term.termId))
  const [isRepeatOpen, setRepeatOpen] = useState(false)
  const mutationKey = organizerEventKeys.roomProposal(term.eventId)
  const proposalMutation = { mutationKey, exact: true }
  const hasPendingProposal = useIsMutating(proposalMutation) > 0
  const isProposing =
    useIsMutating({
      ...proposalMutation,
      predicate: (mutation) => mutation.state.variables === term.termId,
    }) > 0
  const { mutate: propose, isError: hasProposalError } = useMutation({
    mutationKey,
    mutationFn: (termId: string) => proposeRooms(term.eventId, termId),
  })
  // Keep the failure visible across room views, but only accept a draft in its original visit.
  const viewVisit = useRef(0)
  const shouldFocusDraft = useRef(false)
  useLayoutEffect(() => {
    viewVisit.current += 1
    shouldFocusDraft.current = false
  }, [view])
  const attachDraftHeading = useCallback((heading: HTMLHeadingElement | null) => {
    if (!heading || !shouldFocusDraft.current) return
    shouldFocusDraft.current = false
    heading.focus({ preventScroll: true })
    heading.scrollIntoView?.({ block: "start" })
  }, [])
  const data = query.data

  const confirmedWaiting = data?.unassigned.filter((person) => person.status === "CONFIRMED") ?? []
  // The proposal never fills an individual room, so only the other rooms count.
  const hasProposableRooms = data?.rooms.some((room) => !room.individual) ?? false
  const assigned = data?.rooms.flatMap((room) => room.participants) ?? []
  const hasMovableAssigned =
    data?.rooms.some(
      (room) =>
        !room.isLocked &&
        !room.individual &&
        !room.participants.some((person) => person.individualAccommodation) &&
        room.participants.some((person) => person.status === "CONFIRMED" && !person.isLocked),
    ) ?? false
  const canPropose =
    hasProposableRooms &&
    (confirmedWaiting.some((person) => !person.individualAccommodation) || hasMovableAssigned)
  const startProposal = () => {
    if (client.isMutating(proposalMutation) > 0) return
    setRepeatOpen(false)
    const startedIn = viewVisit.current
    propose(term.termId, {
      onSuccess: (proposal) => {
        if (startedIn !== viewVisit.current) return
        shouldFocusDraft.current = true
        onDraftChange(toDraft(proposal))
      },
    })
  }
  const hasOnlyIndividual = confirmedWaiting.length > 0 && !canPropose && hasProposableRooms

  return {
    data,
    attachDraftHeading,
    canPropose,
    hasPendingProposal,
    isProposing,
    hasProposalError,
    hasOnlyIndividual,
    isRepeatOpen,
    lockedCount:
      data?.rooms.reduce(
        (count, room) =>
          count +
          room.participants.filter((person) => room.isLocked === true || person.isLocked === true)
            .length,
        0,
      ) ?? 0,
    requestProposal: () => {
      if (assigned.length > 0) setRepeatOpen(true)
      else startProposal()
    },
    startProposal,
    closeRepeat: () => setRepeatOpen(false),
  }
}
