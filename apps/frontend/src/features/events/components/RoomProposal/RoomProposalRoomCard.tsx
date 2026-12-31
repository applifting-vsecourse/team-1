import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { cn } from "@/lib/utils"

import type { AssignmentRoom } from "@/features/events/api/room-assignments"
import { TeamChip } from "@/features/events/components/TeamChip"
import { useAssignmentLabels } from "@/features/events/hooks/useAssignmentLabels"
import { participantName } from "@/features/events/lib/room-assignment-labels"

import { RoomProposalIndividualBadge } from "./RoomProposalIndividualBadge"

// Figma: Výsledek návrhu · zamčený pokoj · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28247-61231 (mobile 28247-61951)
// Figma (Design system v2): Štítek Individuální u účastníka · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28227-47619
export function RoomProposalRoomCard({
  room,
  proposed,
  staying,
  labelOf,
  nameOf,
  isCompact,
  onEdit,
}: {
  room: AssignmentRoom
  staying: AssignmentRoom["participants"]
  labelOf: (id: string) => string
  proposed: string[]
  nameOf: (id: string) => string
  isCompact: boolean
  onEdit: (id: string) => void
}) {
  const { t } = useTranslation("events")
  const { roomGenderLabel } = useAssignmentLabels()
  const occupied = staying.length + proposed.length + (room.team?.length ?? 0)
  return (
    <Card className={cn("gap-3 py-4", !room.isLocked && "h-full")}>
      <CardHeader
        className={cn(
          "flex gap-x-3 gap-y-1",
          room.isLocked ? "flex-col items-start" : "flex-wrap items-center justify-between",
        )}
      >
        <CardTitle
          className={cn(
            "flex flex-wrap gap-2",
            room.isLocked ? "flex-col items-start" : "items-center",
          )}
        >
          <h4>{room.name}</h4>
          <span className="flex flex-wrap gap-2">
            {room.gender ? <Badge variant="secondary">{roomGenderLabel(room.gender)}</Badge> : null}
            {room.isLocked ? (
              <Badge variant="secondary">{t("roomAssignmentLock.locked")}</Badge>
            ) : null}
          </span>
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          {[
            t("roomProposal.occupancy", {
              occupied,
              beds: room.beds,
            }),
            proposed.length > 0
              ? t("roomProposal.proposedCount", { count: proposed.length })
              : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
        {room.isLocked ? (
          <p className="text-sm text-muted-foreground">{t("roomLock.proposalNote")}</p>
        ) : null}
      </CardHeader>
      {occupied > 0 ? (
        <CardContent>
          <ul className="flex flex-wrap gap-2">
            {staying.map((person) => (
              <li
                key={person.applicationTermId}
                className="flex min-w-0 flex-wrap items-center gap-1.5"
              >
                <span className="inline-flex min-h-8 max-w-full items-center rounded-sm border border-border bg-secondary px-3 text-sm wrap-anywhere">
                  {participantName(person)}
                </span>
                {person.isLocked ? (
                  <Badge variant="secondary">{t("roomAssignmentLock.locked")}</Badge>
                ) : null}
                {person.individualAccommodation ? (
                  <RoomProposalIndividualBadge
                    name={participantName(person)}
                    note={person.accommodationRequest}
                    isCompact={isCompact}
                  />
                ) : null}
              </li>
            ))}
            {room.team?.map((member) => (
              <li key={member.teamMemberTermId}>
                <TeamChip
                  member={member}
                  scope="row"
                />
              </li>
            ))}
            {proposed.map((id) => (
              <li key={id}>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="border-primary bg-accent"
                  aria-label={t("roomProposal.editFor", { name: nameOf(id) })}
                  onClick={() => onEdit(id)}
                >
                  {labelOf(id)}
                </Button>
              </li>
            ))}
          </ul>
        </CardContent>
      ) : null}
    </Card>
  )
}
