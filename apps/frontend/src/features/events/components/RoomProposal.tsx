import { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from "react"
import { useIsMutating, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"

import { organizerEventKeys } from "@/features/events/api/queryKeys"
import { proposeRooms, roomAssignmentsQueryOptions } from "@/features/events/api/room-assignments"
import { toDraft, type RoomDraft } from "@/features/events/components/room-proposal"
import { RoomAssignmentConfirmation } from "@/features/events/components/RoomAssignmentConfirmation"
import { RoomProposalDraft } from "@/features/events/components/RoomProposalDraft"
import { RoomProposalNotices } from "@/features/events/components/RoomProposalNotices"

type Term = { eventId: string; termId: string }

// Automatic proposal of rooms: the button asks the API for a proposal, which is kept as
// an unsaved draft in the browser, can be edited and discarded, and is saved in one request only
// after the organizer confirms it. While a draft exists it takes the place of the room assignment.
// Figma (Design system v2): Organizátor · US-147 · Automatický návrh rozdělení · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=24910-6397
// Figma: Navrhnout rozdělení? · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28063-22422 (mobile 28063-22866)
// Figma (Design system v2): Spustit návrh rozdělení · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=24910-6398 (mobile 24910-6806)
// Figma (Design system v2): Vytváření návrhu · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=24910-7137 (mobile 24910-7561)
// Figma (Design system v2): Rozdělení uloženo · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=24910-11325 (mobile 24910-11747)
// Figma (Design system v2): Není koho navrhnout · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=24910-12092 (mobile 24910-12502)
// Figma (Design system v2): Chyba návrhu · opakovat · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=24910-12835 (mobile 24910-13263)
export function RoomProposal({
  term,
  view,
  children,
  draft,
  onDraftChange,
}: {
  term: Term
  view: "assignment" | "overview"
  draft: RoomDraft | null
  onDraftChange: (draft: RoomDraft | null) => void
  children: (parts: { action: ReactNode; notices: ReactNode; draftView: ReactNode }) => ReactNode
}) {
  const { t } = useTranslation("events")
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
    setRepeatOpen(false)
  }, [view])
  const attachDraftHeading = useCallback((heading: HTMLHeadingElement | null) => {
    if (!heading || !shouldFocusDraft.current) return
    shouldFocusDraft.current = false
    heading.focus({ preventScroll: true })
    heading.scrollIntoView?.({ block: "start" })
  }, [])
  const data = query.data
  if (!data) return <>{children({ action: null, notices: null, draftView: null })}</>

  const confirmedWaiting = data.unassigned.filter((person) => person.status === "CONFIRMED")
  // The proposal never fills an individual room, so only the other rooms count.
  const hasProposableRooms = data.rooms.some((room) => !room.individual)
  const assigned = data.rooms.flatMap((room) => room.participants)
  const hasMovableAssigned = data.rooms.some(
    (room) =>
      !room.individual &&
      !room.participants.some((person) => person.individualAccommodation) &&
      room.participants.some((person) => person.status === "CONFIRMED" && !person.isLocked),
  )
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

  if (draft) {
    return (
      <>
        {children({
          action: null,
          notices: null,
          draftView: (
            <RoomProposalDraft
              data={data}
              draft={draft}
              onDraftChange={onDraftChange}
              attachDraftHeading={attachDraftHeading}
            />
          ),
        })}
      </>
    )
  }

  const action = canPropose ? (
    <PendingButton
      type="button"
      size="lg"
      className="w-55 max-w-full"
      isPending={isProposing}
      disabled={hasPendingProposal}
      onClick={() => {
        if (assigned.length > 0) setRepeatOpen(true)
        else startProposal()
      }}
    >
      {t("roomProposal.start")}
    </PendingButton>
  ) : null
  return (
    <>
      {children({
        action,
        notices: (
          <RoomProposalNotices
            isProposing={isProposing}
            hasProposalError={hasProposalError}
            hasOnlyIndividual={hasOnlyIndividual}
          />
        ),
        draftView: null,
      })}
      {isRepeatOpen ? (
        <RoomAssignmentConfirmation
          title={t("roomProposal.repeatTitle")}
          description={
            <>
              {t("roomProposal.repeatDescription")}
              <br />
              {t("roomProposal.lockedCount", {
                count: assigned.filter((person) => person.isLocked).length,
              })}
            </>
          }
          action={t("roomProposal.start")}
          onConfirm={startProposal}
          onClose={() => setRepeatOpen(false)}
        />
      ) : null}
    </>
  )
}
