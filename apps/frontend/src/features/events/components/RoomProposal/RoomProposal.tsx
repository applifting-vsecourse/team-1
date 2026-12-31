import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { RoomAssignmentConfirmation } from "@/features/events/components/RoomAssignmentConfirmation"
import { useRoomProposal } from "@/features/events/components/RoomProposal/hooks/useRoomProposal"
import { RoomProposalAction } from "@/features/events/components/RoomProposal/RoomProposalAction"
import { RoomProposalDraft } from "@/features/events/components/RoomProposal/RoomProposalDraft"
import { RoomProposalNotices } from "@/features/events/components/RoomProposal/RoomProposalNotices"
import type { RoomDraft } from "@/features/events/lib/room-proposal"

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
  const {
    data,
    attachDraftHeading,
    canPropose,
    hasPendingProposal,
    isProposing,
    hasProposalError,
    hasOnlyIndividual,
    isRepeatOpen,
    lockedCount,
    requestProposal,
    startProposal,
    closeRepeat,
  } = useRoomProposal(term, view, onDraftChange)
  if (!data) return <>{children({ action: null, notices: null, draftView: null })}</>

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

  return (
    <>
      {children({
        action: canPropose ? (
          <RoomProposalAction
            isProposing={isProposing}
            hasPendingProposal={hasPendingProposal}
            onRequestProposal={requestProposal}
          />
        ) : null,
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
              {t("roomProposal.lockedCount", { count: lockedCount })}
            </>
          }
          action={t("roomProposal.start")}
          onConfirm={startProposal}
          onClose={closeRepeat}
        />
      ) : null}
    </>
  )
}
