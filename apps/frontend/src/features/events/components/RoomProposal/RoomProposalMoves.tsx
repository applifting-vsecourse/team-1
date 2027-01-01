import { useTranslation } from "react-i18next"

import { Card } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"

import { type changedPlacements } from "@/features/events/lib/room-proposal"

/** People the proposal takes out of the room they already have. */
export function RoomProposalMoves({
  moves,
  nameOf,
  roomName,
}: {
  moves: ReturnType<typeof changedPlacements>
  nameOf: (applicationTermId: string) => string
  roomName: (roomId: string) => string
}) {
  const { t } = useTranslation("events")
  if (moves.length === 0) return null
  return (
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
  )
}
