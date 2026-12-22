import { useTranslation } from "react-i18next"

import type { AssignmentParticipant, AssignmentRoom } from "@/features/events/api/room-assignments"

type Gender = "FEMALE" | "MALE"

/** Free beds of a room, extra beds included. Never negative: an overfilled room is just full. */
export const freeBedCount = (
  room: Pick<AssignmentRoom, "beds" | "participants" | "team">,
): number => Math.max(0, room.beds - occupiedBeds(room))

/** Everyone who sleeps in the room: participants and the organizing team (D-372). */
export const assignmentChipClass =
  "inline-flex min-h-9 max-w-full items-center gap-1.5 rounded-lg border border-border bg-secondary px-2 py-1 text-sm"

export const occupiedBeds = (room: Pick<AssignmentRoom, "participants" | "team">): number =>
  room.participants.length + (room.team?.length ?? 0)

export const participantName = (
  participant: Pick<AssignmentParticipant, "firstName" | "lastName">,
): string => `${participant.firstName} ${participant.lastName}`

export const participantInitials = (
  participant: Pick<AssignmentParticipant, "firstName" | "lastName">,
): string => `${participant.firstName.charAt(0)}${participant.lastName.charAt(0)}`.toUpperCase()

/** Matches the server's mixed-gender check: team members count, individual requests do not. */
export function roomWarningGenderCounts(room: AssignmentRoom) {
  const people = [
    ...room.participants.filter((person) => !person.individualAccommodation),
    ...(room.team ?? []),
  ]
  const women = people.filter(({ gender }) => gender === "FEMALE").length
  return { women, men: people.length - women }
}

/**
 * Rooms in the order the assignment dialog offers them: rooms of the participant's gender first,
 * then rooms without a gender, then rooms of the other gender; within a group the most free beds
 * first (full rooms last), ties by room name.
 */
export function sortRoomsForAssignment<
  T extends Pick<AssignmentRoom, "name" | "gender" | "beds" | "participants" | "team">,
>(rooms: readonly T[], gender: Gender): T[] {
  const group = (room: T): number => (room.gender === gender ? 0 : room.gender === null ? 1 : 2)
  return [...rooms].sort(
    (a, b) =>
      group(a) - group(b) ||
      freeBedCount(b) - freeBedCount(a) ||
      a.name.localeCompare(b.name, "cs", { numeric: true }),
  )
}

const normalize = (name: string): string => name.trim().toLocaleLowerCase("cs")
export const sameRoomName = (a: string, b: string): boolean => normalize(a) === normalize(b)

/** Texts of the room assignment that several components share. */
export function useAssignmentLabels() {
  const { t } = useTranslation("events")
  const genderLabel = (gender: Gender): string =>
    t(gender === "FEMALE" ? "roomAssignments.female" : "roomAssignments.male")
  const roomGenderLabel = (gender: Gender): string =>
    t(gender === "FEMALE" ? "rooms.female" : "rooms.male")
  const roomTitle = (room: Pick<AssignmentRoom, "name" | "gender" | "extraBeds">): string =>
    [
      room.name,
      room.gender ? roomGenderLabel(room.gender) : null,
      room.extraBeds > 0 ? t("roomAssignments.extraBeds", { count: room.extraBeds }) : null,
    ]
      .filter(Boolean)
      .join(" · ")
  return {
    roomCapacityLabel: (room: Pick<AssignmentRoom, "capacity" | "extraBeds">) => {
      const base = t("roomAssignments.capacityBeds", { count: room.capacity })
      return room.extraBeds > 0
        ? `${base} + ${t("rooms.extraBedsCount", { count: room.extraBeds })}`
        : base
    },
    genderLabel,
    roomGenderLabel,
    roomTitle,
    statusLabel: (status: AssignmentParticipant["status"]): string =>
      t(
        status === "TO_EVALUATE"
          ? "roomAssignments.statusToEvaluate"
          : "roomAssignments.statusConfirmed",
      ),
    freeBedsLabel: (room: Pick<AssignmentRoom, "beds" | "participants" | "team">): string => {
      const free = freeBedCount(room)
      return free === 0 ? t("roomAssignments.full") : t("roomAssignments.freeBeds", { count: free })
    },
  }
}
