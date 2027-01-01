import { useTranslation } from "react-i18next"

import { CountBadge } from "@/features/events/components/CountBadge"

/** On a phone the count of the unassigned stays under the top bar while the rooms scroll. */
export function StickyUnassignedCount({
  count,
  hasTeam,
  isAllDone,
}: {
  count: number
  hasTeam: boolean
  isAllDone: boolean
}) {
  const { t } = useTranslation("events")
  const title = t(
    hasTeam ? "roomAssignments.unassignedPeopleTitle" : "roomAssignments.unassignedTitle",
  )
  return (
    <div
      role="status"
      aria-label={title}
      className="sticky top-29 z-10 -mx-4 flex items-center gap-2 border-b border-border bg-card px-4 py-2.5 lg:top-0 xl:hidden"
    >
      <span className="flex-1 text-sm font-medium">{title}</span>
      <CountBadge
        count={count}
        isAllDone={isAllDone}
      />
    </div>
  )
}
