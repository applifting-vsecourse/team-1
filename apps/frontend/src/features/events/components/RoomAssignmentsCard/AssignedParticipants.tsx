import type { ComponentProps } from "react"
import { useTranslation } from "react-i18next"

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"

import { occupiedBeds, participantName } from "@/features/events/lib/room-assignment-labels"

import { RoomPeopleChips } from "./RoomPeopleChips"
import type { AssignmentRoomProps } from "./types"

export function AssignedParticipants({
  room,
  scope,
  peopleActions,
  isParticipantsOpen,
  onToggleParticipants,
}: ComponentProps<typeof RoomPeopleChips> &
  Pick<AssignmentRoomProps, "isParticipantsOpen" | "onToggleParticipants">) {
  const { t } = useTranslation("events")
  const first = room.participants[0]
  const firstTeam = room.team?.[0]
  if (!first && !firstTeam) return null

  const name = first ? participantName(first) : (firstTeam?.name ?? "")
  const remaining = occupiedBeds(room) - 1
  const teamCount = room.team?.length ?? 0
  const summary = teamCount
    ? t("roomAssignments.teamSummary", { participants: room.participants.length, team: teamCount })
    : remaining
      ? t("roomAssignments.listPreview", { first: name, count: remaining })
      : name
  return (
    <Accordion
      type="single"
      collapsible
      value={isParticipantsOpen ? room.id : ""}
      onValueChange={onToggleParticipants}
    >
      <AccordionItem value={room.id}>
        <AccordionTrigger
          className="min-h-control items-center gap-2 py-2"
          aria-label={t("roomAssignments.listLabel", {
            list: t("roomAssignments.participantsColumn"),
            summary,
          })}
        >
          <span className="min-w-0 wrap-anywhere">{summary}</span>
        </AccordionTrigger>
        <AccordionContent className="pb-2">
          <RoomPeopleChips
            room={room}
            scope={scope}
            peopleActions={peopleActions}
          />
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  )
}
