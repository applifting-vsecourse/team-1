import { useTranslation } from "react-i18next"

import type { AssignmentParticipant, AssignmentRoom } from "@/features/events/api/room-assignments"
import { freeBedCount, type Gender } from "@/features/events/lib/room-assignment-labels"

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
