import { useTranslation } from "react-i18next"

import { formatWeekdayDate } from "@/lib/date"

import type { OccupancyPeriod } from "@/features/events/components/NightlyView/lib/nightly-occupancy-periods"
import { NightlyStayBadge } from "@/features/events/components/NightlyView/NightlyStayBadge"

export function NightlyOccupancyPeriod({
  startsOn,
  lastNight,
  occupied,
  changes,
  beds,
  isConstant,
}: OccupancyPeriod & { beds: number; isConstant: boolean }) {
  const { t } = useTranslation("events")

  return (
    <li className="space-y-2 py-2">
      <div className="flex items-start justify-between gap-2">
        <span>
          {isConstant ? (
            t("nightlyOccupancy.allNights")
          ) : (
            <>
              <time dateTime={startsOn}>{formatWeekdayDate(startsOn)}</time>
              {lastNight !== startsOn && (
                <>
                  {" "}
                  – <time dateTime={lastNight}>{formatWeekdayDate(lastNight)}</time>
                </>
              )}
            </>
          )}
        </span>
        <span className="shrink-0 font-semibold tabular-nums">
          {occupied} / {beds}
        </span>
      </div>
      {changes.map((change) => (
        <div
          key={change.id}
          className="flex"
        >
          <NightlyStayBadge
            kind={change.kind}
            fullName={`${change.firstName} ${change.lastName}`.trim()}
          />
        </div>
      ))}
    </li>
  )
}
