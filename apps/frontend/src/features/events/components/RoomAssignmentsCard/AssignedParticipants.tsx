import type { ComponentProps } from "react"
import { useTranslation } from "react-i18next"

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"

import { ParticipantGenderIcon } from "@/features/events/components/ParticipantGenderIcon"
import { useAssignmentLabels } from "@/features/events/hooks/useAssignmentLabels"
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
  const { genderLabel } = useAssignmentLabels()
  const first = room.participants[0]
  const firstTeam = room.team?.[0]
  if (!first && !firstTeam) return null

  const name = first ? participantName(first) : (firstTeam?.name ?? "")
  const remaining = occupiedBeds(room) - 1
  const teamCount = room.team?.length ?? 0
  const previewGender = !isParticipantsOpen && teamCount === 0 ? first?.gender : undefined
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
        <div className="flex items-center gap-2">
          {previewGender && <ParticipantGenderIcon gender={previewGender} />}
          <div className="min-w-0 flex-1">
            <AccordionTrigger
              className="min-h-control items-center gap-2 py-2"
              aria-label={t("roomAssignments.listLabel", {
                list: t("roomAssignments.participantsColumn"),
                summary,
              })}
              aria-description={previewGender && genderLabel(previewGender)}
            >
              <span className="min-w-0 flex-1 wrap-anywhere">{summary}</span>
            </AccordionTrigger>
          </div>
        </div>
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
