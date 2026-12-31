import { useTranslation } from "react-i18next"

import { termLine } from "@/features/events/components/room-assignment-terms"
import type { GroupDestination } from "@/features/events/lib/room-group-selection"

export function RoomGroupSummary({
  destinations,
  termCount,
  isChoosingPeople,
}: {
  destinations: GroupDestination[]
  termCount: number
  isChoosingPeople: boolean
}) {
  const { t } = useTranslation("events")
  const total = destinations.reduce((sum, { people }) => sum + people.length, 0)
  return (
    <div
      className="space-y-1 rounded-md bg-accent p-3 text-sm"
      role="status"
    >
      {!isChoosingPeople ? (
        <p className="font-semibold">{t("roomGroup.selectedTerms", { count: termCount })}</p>
      ) : (
        <>
          <p className="font-semibold">
            {t("roomGroup.selected", {
              assignments: total,
              terms: destinations.length,
            })}
          </p>
          {destinations
            .filter(({ extraBeds }) => extraBeds > 0)
            .map((term) => (
              <p key={term.termId}>
                {t("roomGroup.bedsSummary", {
                  term: termLine(term),
                  beds: t("roomGroup.beds", { count: term.extraBeds }),
                })}
              </p>
            ))}
          {destinations.some(
            ({ lockedRooms, people }) =>
              lockedRooms.size || people.some(({ roomAssignment }) => roomAssignment?.isLocked),
          ) && <p>{t("roomGroup.lockSummary")}</p>}
        </>
      )}
    </div>
  )
}
