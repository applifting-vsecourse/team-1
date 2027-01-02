import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

import type { AssignmentParticipant } from "@/features/events/api/room-assignments"
import { ParticipantGenderIcon } from "@/features/events/components/ParticipantGenderIcon"
import { RoomApplicationName } from "@/features/events/components/RoomApplicationName"
import { RoomStatusIcon } from "@/features/events/components/RoomStatusIcon"
import {
  focusHighlightedParticipant,
  participantHighlightClass,
} from "@/features/events/lib/participant-highlight"
import { participantName } from "@/features/events/lib/room-assignment-labels"

import { BirthYear } from "./BirthYear"
import { NameCell } from "./NameCell"
import { ParticipantBedMenu } from "./ParticipantBedMenu"
import type { RoomControls } from "./types"

export function ParticipantBedRow({
  participant,
  roomId,
  rowClass,
  extra,
  controls,
}: {
  participant: AssignmentParticipant
  roomId: string
  rowClass: string
  extra: ReactNode
  controls?: RoomControls
}) {
  const { t } = useTranslation("events")
  const isHighlighted = controls?.highlightedParticipant === participant.applicationTermId
  return (
    <li
      ref={isHighlighted ? focusHighlightedParticipant : undefined}
      tabIndex={isHighlighted ? -1 : undefined}
      data-participant-highlighted={isHighlighted || undefined}
      className={cn(rowClass, isHighlighted && participantHighlightClass)}
    >
      <span
        aria-hidden
        className="size-3 shrink-0 rounded-full bg-primary print:hidden"
      />
      <NameCell
        participant={participant}
        roomId={roomId}
        onMove={controls?.canEdit ? () => controls.onMove(participant) : undefined}
      >
        <ParticipantGenderIcon
          gender={participant.gender}
          isPrintOnly={!controls}
        />
        {controls ? (
          <RoomApplicationName
            eventId={controls.term.eventId}
            applicationId={participant.applicationId}
            name={participantName(participant)}
          />
        ) : (
          <span className="break-words">{participantName(participant)}</span>
        )}
        {participant.isLocked ? (
          <RoomStatusIcon
            kind="participant"
            name={participantName(participant)}
          />
        ) : null}
        {participant.status === "TO_EVALUATE" ? (
          <Badge
            variant="secondary"
            className="shrink-0 print:border print:border-black print:bg-transparent print:text-black"
          >
            {t("roomAssignments.statusToEvaluate")}
          </Badge>
        ) : null}
      </NameCell>
      <BirthYear year={participant.birthYear} />
      {extra}
      {controls?.canEdit ? (
        <ParticipantBedMenu
          participant={participant}
          controls={controls}
        />
      ) : null}
    </li>
  )
}
