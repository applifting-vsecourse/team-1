import { useSyncExternalStore, type Ref } from "react"
import { TriangleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

import type { RoomAssignments } from "@/features/events/api/room-assignments"
import { participantName } from "@/features/events/components/room-assignment-labels"
import {
  changedPlacements,
  proposedIn,
  stayingIn,
  unfulfilledWishes,
  type RoomDraft,
} from "@/features/events/components/room-proposal"
import { RoomProposalIndividualBadge } from "@/features/events/components/RoomProposalIndividualBadge"
import { RoomProposalRoomCard } from "@/features/events/components/RoomProposalRoomCard"

const compactProposal = () => window.matchMedia?.("(width < 48rem), (hover: none)")

function subscribeToProposalViewport(onChange: () => void) {
  const media = compactProposal()
  media?.addEventListener("change", onChange)
  return () => media?.removeEventListener("change", onChange)
}

const isCompactProposal = () => compactProposal()?.matches ?? false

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
  const isCompact = useSyncExternalStore(subscribeToProposalViewport, isCompactProposal)
  const people = new Map(
    [...data.unassigned, ...data.rooms.flatMap((room) => room.participants)].map((person) => [
      person.applicationTermId,
      person,
    ]),
  )
  const changes = changedPlacements(draft)
  const moves = changes.filter((change) => change.previousRoomId)
  const count = changes.length - moves.length
  const roomName = (id: string) => data.rooms.find((room) => room.id === id)?.name ?? id
  const failedWishes = unfulfilledWishes(data.rooms, draft)
  // An individual room has no gender either, but it never makes the rooms shared.
  const hasSharedRooms = data.rooms.some((room) => room.gender === null && !room.individual)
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
      {draft.unplaced.length > 0 || failedWishes.length > 0 ? (
        <Card className="gap-4 py-4">
          {draft.unplaced.length > 0 ? (
            <section className="flex flex-col gap-2 px-6">
              <h4 className="text-sm font-semibold">
                {t("roomProposal.noBedTitle", { count: draft.unplaced.length })}
              </h4>
              <ul className="flex flex-col gap-1 text-sm text-muted-foreground">
                {draft.unplaced.map((item) => {
                  const person = people.get(item.applicationTermId)
                  const name = nameOf(item.applicationTermId)
                  if (item.reason === "INDIVIDUAL_ACCOMMODATION") {
                    return (
                      <li key={item.applicationTermId}>
                        <div className="flex flex-wrap items-center gap-2">
                          <span>{name}</span>
                          <RoomProposalIndividualBadge
                            name={name}
                            note={person?.accommodationRequest ?? null}
                            isCompact={isCompact}
                          />
                        </div>
                        <p>{t("roomProposal.individual")}</p>
                      </li>
                    )
                  }

                  const reason = hasSharedRooms
                    ? t("roomProposal.noBedAny")
                    : t(
                        person?.gender === "MALE"
                          ? "roomProposal.noBedMale"
                          : "roomProposal.noBedFemale",
                      )
                  return (
                    <li key={item.applicationTermId}>
                      {name} · {reason}
                    </li>
                  )
                })}
              </ul>
            </section>
          ) : null}
          {failedWishes.length > 0 ? (
            <section
              className={`flex flex-col gap-2 px-6 ${draft.unplaced.length > 0 ? "border-t border-border pt-4" : ""}`}
            >
              <h4 className="text-sm font-semibold">
                {t("roomProposal.wishesTitle", { count: failedWishes.length })}
              </h4>
              <ul className="flex flex-col gap-1 text-sm text-muted-foreground">
                {failedWishes.map((wish) => (
                  <li key={`${wish.applicationTermId}:${wish.name}`}>
                    {t("roomProposal.wishLine", {
                      name: nameOf(wish.applicationTermId),
                      wish: wish.name,
                    })}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </Card>
      ) : null}
      {moves.length > 0 ? (
        <Card className="gap-3 p-4">
          <h4
            id="proposal-moves"
            className="text-xl font-semibold"
          >
            {t("roomProposal.movesCount", { count: moves.length })}
          </h4>
          <Table
            aria-labelledby="proposal-moves"
            className="table-fixed [&_tr>*]:wrap-anywhere [&_tr>*]:whitespace-normal [&_tr>*:first-child]:pl-0 [&_tr>*:last-child]:pr-0"
          >
            <TableHeader>
              <TableRow>
                <TableHead className="max-sm:w-2/5">{t("roomProposal.moveParticipant")}</TableHead>
                <TableHead>{t("roomProposal.moveSource")}</TableHead>
                <TableHead>{t("roomProposal.moveTo")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {moves.map(({ applicationTermId, roomId, previousRoomId }) => (
                <TableRow key={applicationTermId}>
                  <TableCell className="font-medium">{nameOf(applicationTermId)}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {previousRoomId ? roomName(previousRoomId) : ""}
                  </TableCell>
                  <TableCell>{roomName(roomId)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      ) : null}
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
