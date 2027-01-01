import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"

import type { TermRooms } from "@/features/events/api/rooms"
import { RoomWishesOverview } from "@/features/events/components/RoomWishesOverview/RoomWishesOverview"

import { RoomDistributionCard } from "./RoomDistributionCard"
import { RoomsPublicationCard } from "./RoomsPublicationCard"

/** Above the rooms: the proposal, the wishes and the publication, or a note that a draft waits. */
export function RoomDistribution({
  term,
  isInspectingSavedRooms,
  proposalAction,
  proposalNotices,
  onChanged,
}: {
  term: TermRooms
  /** The saved rooms are only looked into while an unsaved proposal exists. */
  isInspectingSavedRooms: boolean
  proposalAction: ReactNode
  proposalNotices: ReactNode
  onChanged: () => Promise<void>
}) {
  const { t } = useTranslation("events")
  if (isInspectingSavedRooms) {
    return (
      <Alert className="print:hidden">
        <AlertTitle>{t("roomProposal.unsavedTitle")}</AlertTitle>
        <AlertDescription>{t("roomProposal.inspectSavedDescription")}</AlertDescription>
      </Alert>
    )
  }
  return (
    <RoomWishesOverview
      eventId={term.eventId}
      termId={term.termId}
    >
      {(wishesAction) => (
        <RoomDistributionCard
          actions={
            <>
              {proposalAction}
              {wishesAction}
            </>
          }
          publication={
            <RoomsPublicationCard
              term={term}
              onChanged={onChanged}
            />
          }
          notices={proposalNotices}
        />
      )}
    </RoomWishesOverview>
  )
}
