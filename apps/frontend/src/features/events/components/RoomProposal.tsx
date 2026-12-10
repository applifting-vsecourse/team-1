import { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from "react"
import { useIsMutating, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { TriangleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { notify } from "@/lib/notify"
import { eventKeys } from "@/lib/queryKeys"

import {
  proposeRooms,
  roomAssignmentsQueryOptions,
  saveRoomProposal,
  type RoomProposal as Proposal,
} from "@/features/events/api/room-assignments"
import { participantName } from "@/features/events/components/room-assignment-labels"
import {
  changedPlacements,
  movableBeds,
  toDraft,
  unfulfilledWishes,
  type RoomDraft,
} from "@/features/events/components/room-proposal"
import { RoomAssignmentConfirmation } from "@/features/events/components/RoomAssignmentConfirmation"
import {
  ConfirmProposalDialog,
  EditProposalDialog,
} from "@/features/events/components/RoomProposalDialogs"
import { RoomProposalDraftView } from "@/features/events/components/RoomProposalDraftView"

type Term = { eventId: string; termId: string }

// Automatic proposal of rooms: the button asks the API for a proposal, which is kept as
// an unsaved draft in the browser, can be edited and discarded, and is saved in one request only
// after the organizer confirms it. While a draft exists it takes the place of the room assignment.
// Figma (Design system v2): Organizátor · US-147 · Automatický návrh rozdělení · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=24910-6397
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
  const [editing, setEditing] = useState<string | null>(null)
  const [dialog, setDialog] = useState<"save" | "discard" | "repeat" | null>(null)
  const mutationKey = ["events", term.eventId, "propose-rooms"]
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
  const save = useMutation({
    mutationFn: (placements: Proposal["placements"]) =>
      saveRoomProposal(term.eventId, term.termId, placements),
  })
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
    setDialog(null)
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
    const unfulfilled = unfulfilledWishes(data.rooms, draft).length
    const editedPerson = [...data.unassigned, ...assigned].find(
      (person) => person.applicationTermId === editing,
    )
    const placements = changedPlacements(draft)
    const moves = placements.filter((placement) => placement.previousRoomId).length
    const newAssignments = placements.length - moves
    const confirmSave = async () => {
      try {
        await save.mutateAsync(placements)
      } catch {
        return
      }
      await client.invalidateQueries({ queryKey: eventKeys.detail(term.eventId) })
      notify.success(
        t("roomProposal.savedTitle"),
        [
          t("roomProposal.savedAssigned", { count: newAssignments }),
          draft.unplaced.length > 0
            ? t("roomProposal.savedNoBed", { count: draft.unplaced.length })
            : null,
        ]
          .filter(Boolean)
          .join(" "),
      )
      setDialog(null)
      onDraftChange(null)
    }
    const draftView = (
      <div className="flex flex-col gap-6 print:hidden">
        <RoomProposalDraftView
          data={data}
          draft={draft}
          headingRef={attachDraftHeading}
          onEdit={setEditing}
          onSave={() => {
            save.reset()
            setDialog("save")
          }}
          onDiscard={() => setDialog("discard")}
        />
        {editedPerson ? (
          <EditProposalDialog
            key={editedPerson.applicationTermId}
            name={participantName(editedPerson)}
            beds={movableBeds(data.rooms, draft, editedPerson)}
            onClose={() => setEditing(null)}
            onApply={(roomId) => {
              onDraftChange({
                ...draft,
                placements: { ...draft.placements, [editedPerson.applicationTermId]: roomId },
              })
              setEditing(null)
            }}
          />
        ) : null}
        {dialog === "save" ? (
          <ConfirmProposalDialog
            summary={{
              assigned: newAssignments,
              moves,
              unplaced: draft.unplaced.length,
              wishes: unfulfilled,
            }}
            isPending={save.isPending}
            error={save.error}
            onClose={() => setDialog(null)}
            onConfirm={() => void confirmSave()}
          />
        ) : null}
        {dialog === "discard" ? (
          <ConfirmProposalDialog
            onClose={() => setDialog(null)}
            onConfirm={() => {
              setDialog(null)
              onDraftChange(null)
            }}
          />
        ) : null}
      </div>
    )
    return <>{children({ action: null, notices: null, draftView })}</>
  }

  const action = canPropose ? (
    <PendingButton
      type="button"
      size="lg"
      className="w-55 max-w-full"
      isPending={isProposing}
      disabled={hasPendingProposal}
      onClick={() => {
        if (assigned.length > 0) setDialog("repeat")
        else startProposal()
      }}
    >
      {t("roomProposal.start")}
    </PendingButton>
  ) : null
  const notices =
    isProposing || hasProposalError || hasOnlyIndividual ? (
      <div className="flex flex-col gap-4">
        {isProposing ? (
          <Alert>
            <TriangleAlert aria-hidden />
            <AlertTitle>{t("roomProposal.creatingTitle")}</AlertTitle>
            <AlertDescription>{t("roomProposal.creatingDescription")}</AlertDescription>
          </Alert>
        ) : null}
        {hasProposalError ? (
          <Alert variant="destructive">
            <TriangleAlert aria-hidden />
            <AlertTitle>{t("roomProposal.failedTitle")}</AlertTitle>
            <AlertDescription>{t("roomProposal.failedDescription")}</AlertDescription>
          </Alert>
        ) : null}
        {hasOnlyIndividual ? (
          <Alert>
            <TriangleAlert aria-hidden />
            <AlertTitle>{t("roomProposal.nobodyTitle")}</AlertTitle>
            <AlertDescription>{t("roomProposal.nobodyDescription")}</AlertDescription>
          </Alert>
        ) : null}
      </div>
    ) : null
  return (
    <>
      {children({ action, notices, draftView: null })}
      {dialog === "repeat" ? (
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
          onClose={() => setDialog(null)}
        />
      ) : null}
    </>
  )
}
