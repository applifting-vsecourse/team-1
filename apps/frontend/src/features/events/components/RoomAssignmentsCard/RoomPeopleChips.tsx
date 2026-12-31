import { TeamChip } from "@/features/events/components/TeamChip"

import { ParticipantChip } from "./ParticipantChip"
import type { AssignmentRoomProps } from "./types"

export function RoomPeopleChips({
  room,
  scope,
  peopleActions,
}: Pick<AssignmentRoomProps, "room" | "peopleActions"> & {
  scope: "row" | "card"
}) {
  return (
    <div className={scope === "card" ? "grid gap-1.5" : "flex flex-wrap gap-1.5"}>
      {room.participants.map((participant) => (
        <ParticipantChip
          key={participant.applicationTermId}
          participant={participant}
          room={room}
          scope={scope}
          onMove={() => peopleActions.onMoveParticipant(participant)}
          onRemove={() => peopleActions.onRemoveParticipant(participant)}
          onToggleLock={() => peopleActions.onToggleLock(participant)}
        />
      ))}
      {(room.team ?? []).map((member) => (
        <TeamChip
          key={member.teamMemberTermId}
          member={member}
          scope={scope}
          actions={{
            roomId: room.id,
            onMove: () => peopleActions.onMoveTeam(member),
            onRemove: () => peopleActions.onRemoveTeam(member),
          }}
        />
      ))}
    </div>
  )
}
