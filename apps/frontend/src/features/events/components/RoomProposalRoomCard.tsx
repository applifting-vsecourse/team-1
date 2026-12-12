import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

import type { AssignmentRoom } from "@/features/events/api/room-assignments"
import {
  participantName,
  useAssignmentLabels,
} from "@/features/events/components/room-assignment-labels"
import { RoomProposalIndividualBadge } from "@/features/events/components/RoomProposalIndividualBadge"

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
  return (
    <Card className="h-full gap-3 py-4">
      <CardHeader className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <CardTitle className="flex flex-wrap items-center gap-2">
          <h4>{room.name}</h4>
          {room.gender ? <Badge variant="secondary">{roomGenderLabel(room.gender)}</Badge> : null}
        </CardTitle>
        <p className="text-sm text-muted-foreground">
          {[
            t("roomProposal.occupancy", {
              occupied: staying.length + proposed.length,
              beds: room.beds,
            }),
            proposed.length > 0
              ? t("roomProposal.proposedCount", { count: proposed.length })
              : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </CardHeader>
      {staying.length + proposed.length > 0 ? (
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
