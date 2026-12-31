import type { Ref } from "react"
import { TriangleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

import type { RoomAssignments } from "@/features/events/api/room-assignments"
import { useIsCompactProposal } from "@/features/events/components/RoomProposal/hooks/useIsCompactProposal"
import { participantName } from "@/features/events/lib/room-assignment-labels"
import {
  changedPlacements,
  peopleById,
  proposedIn,
  stayingIn,
  unfulfilledWishes,
  type RoomDraft,
} from "@/features/events/lib/room-proposal"

import { RoomProposalMoves } from "./RoomProposalMoves"
import { RoomProposalRoomCard } from "./RoomProposalRoomCard"
import { RoomProposalUnresolved } from "./RoomProposalUnresolved"

// Figma: Návrh rozdělení s přesuny · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28423-57462 (mobile 28423-57836)
// Figma (Design system v2): Neuložený návrh rozdělení · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=24910-7903 (mobile 24910-8356)
/** The unsaved proposal: rooms with the proposed people, who stays without a bed and which wishes fail. */
export function RoomProposalDraftView({
  data,
  draft,
  headingRef,
  onEdit,
  onSave,
  onDiscard,
}: {
  data: RoomAssignments
  draft: RoomDraft
  headingRef: Ref<HTMLHeadingElement>
  onEdit: (applicationTermId: string) => void
  onSave: () => void
  onDiscard: () => void
}) {
  const { t } = useTranslation("events")
  const isCompact = useIsCompactProposal()
  const people = peopleById(data)
  const changes = changedPlacements(draft)
  const moves = changes.filter((change) => change.previousRoomId)
  const count = changes.length - moves.length
  const roomName = (id: string) => data.rooms.find((room) => room.id === id)?.name ?? id
  const failedWishes = unfulfilledWishes(data.rooms, draft)
  const nameOf = (id: string): string => {
    const person = people.get(id)
    return person ? participantName(person) : id
  }
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h3
          ref={headingRef}
          tabIndex={-1}
          className="scroll-mt-32 text-xl font-semibold lg:scroll-mt-24"
        >
          {t("roomProposal.title")}
        </h3>
        <Badge variant="secondary">{t("roomProposal.newAssignments", { count })}</Badge>
        {moves.length > 0 ? (
          <Badge variant="warning">{t("roomProposal.movesCount", { count: moves.length })}</Badge>
        ) : null}
        {failedWishes.length > 0 ? (
          <Badge variant="warning">
            {t("roomProposal.unfulfilledWishes", { count: failedWishes.length })}
          </Badge>
        ) : null}
        {data.summary.violations > 0 ? (
          <Badge variant="warning">
            {t("roomProposal.violations", { count: data.summary.violations })}
          </Badge>
        ) : null}
      </div>
      <Alert className="py-3">
        <TriangleAlert aria-hidden />
        <AlertTitle>{t("roomProposal.unsavedTitle")}</AlertTitle>
        <AlertDescription>{t("roomProposal.unsavedDescription")}</AlertDescription>
      </Alert>
      <ul className="grid gap-4 md:grid-cols-2">
        {data.rooms.map((room) => (
          <li key={room.id}>
            <RoomProposalRoomCard
              room={room}
              proposed={proposedIn(draft, room.id)}
              staying={stayingIn(room, draft)}
              labelOf={(id) => {
                const previous = draft.previousRooms?.[id]
                return previous && previous !== room.id
                  ? t("roomProposal.moveFrom", { name: nameOf(id), room: roomName(previous) })
                  : nameOf(id)
              }}
              nameOf={nameOf}
              isCompact={isCompact}
              onEdit={onEdit}
            />
          </li>
        ))}
      </ul>
      <RoomProposalUnresolved
        data={data}
        draft={draft}
        nameOf={nameOf}
        isCompact={isCompact}
      />
      <RoomProposalMoves
        moves={moves}
        nameOf={nameOf}
        roomName={roomName}
      />
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-4">
        <Button
          type="button"
          variant="ghost"
          size="lg"
          className="max-sm:w-full"
          onClick={onDiscard}
        >
          {t("roomProposal.discard")}
        </Button>
        <Button
          type="button"
          size="lg"
          className="max-sm:w-full"
          disabled={changes.length === 0}
          onClick={onSave}
        >
          {t("roomProposal.save")}
        </Button>
      </div>
    </div>
  )
}
