import { useTranslation } from "react-i18next"

import { formatWeekdayDate } from "@/lib/date"

import { NightlyStayBadge } from "@/features/events/components/NightlyStayBadge"
import type { OccupancyPeriod } from "@/features/events/lib/nightly-occupancy-periods"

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
          className="flex flex-wrap items-center gap-x-2 gap-y-1"
        >
          <NightlyStayBadge
            kind={change.kind}
            fullName={`${change.firstName} ${change.lastName}`.trim()}
          />
          <span
            aria-hidden
            className="text-sm text-muted-foreground"
          >
            {t(
              change.kind === "arrival"
                ? "nightlyOccupancy.lateArrival"
                : "nightlyOccupancy.earlyDeparture",
            )}
          </span>
        </div>
      ))}
    </li>
  )
}
