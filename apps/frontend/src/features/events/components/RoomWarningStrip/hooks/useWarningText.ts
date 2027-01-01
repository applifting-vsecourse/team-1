import { useTranslation } from "react-i18next"

import type { AssignmentRoom, RoomWarning } from "@/features/events/api/room-assignments"
import { occupiedBeds, roomWarningGenderCounts } from "@/features/events/lib/room-assignment-labels"

/** The text of one room warning, with the people counted from the room itself. */
export function useWarningText() {
  const { t } = useTranslation("events")
  return (warning: RoomWarning, room: AssignmentRoom): string => {
    if (warning.kind === "MIXED_GENDER") {
      const { women, men } = roomWarningGenderCounts(room)
      const counts = t("roomWarnings.mixedGender", {
        women: t("roomWarnings.women", { count: women }),
        men: t("roomWarnings.men", { count: men }),
      })
      const exclusions = room.participants
        .filter((person) => person.individualAccommodation)
        .map((person) =>
          t("roomWarnings.excludedIndividual", { name: `${person.firstName} ${person.lastName}` }),
        )
      return [counts, ...exclusions].join(" ")
    }
    return t("roomWarnings.overcrowded", {
      people: occupiedBeds(room),
      beds: room.beds,
    })
  }
}
