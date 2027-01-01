import { useTranslation } from "react-i18next"

import { CountBadge } from "@/features/events/components/CountBadge"

/** The title of the panel with the count; with the organizing team listed it speaks of people. */
export function UnassignedHeader({
  count,
  hasTeam,
  isAllDone,
}: {
  count: number
  hasTeam: boolean
  isAllDone: boolean
}) {
  const { t } = useTranslation("events")
  return (
    <div className="flex flex-col gap-1 px-3 pt-3 pb-2.5">
      <div className="flex items-center gap-2">
        <h4 className="flex-1 text-sm font-semibold">
          {t(hasTeam ? "roomAssignments.unassignedPeopleTitle" : "roomAssignments.unassignedTitle")}
        </h4>
        <span
          aria-label={t(
            hasTeam ? "roomAssignments.unassignedPeopleStatus" : "roomAssignments.unassignedStatus",
            { count },
          )}
        >
          <CountBadge
            count={count}
            isAllDone={isAllDone}
          />
        </span>
      </div>
    </div>
  )
}
