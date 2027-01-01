import { CheckCircle2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import type { RoomCapacityIncrease } from "@/lib/room-capacity-increase"

import type { OccupancyFigures } from "@/features/event-overview/api/occupancy"

/** What the beds just added in the rooms changed in the term. */
export function CapacityIncreaseAlert({
  increase,
  figures,
}: {
  increase: RoomCapacityIncrease
  /** The figures of the gender the beds were added to. */
  figures: OccupancyFigures
}) {
  const { t } = useTranslation("eventOverview")
  return (
    <Alert
      role="status"
      className="border-border bg-status-success-bg"
    >
      <CheckCircle2 aria-hidden="true" />
      <AlertTitle className="line-clamp-none">
        {t(increase.gender === "FEMALE" ? "capacity.increasedWomen" : "capacity.increasedMen", {
          addedBeds: increase.addedBeds,
        })}
      </AlertTitle>
      <AlertDescription>
        {t(
          increase.gender === "FEMALE"
            ? "capacity.increaseWomenDetail"
            : "capacity.increaseMenDetail",
          {
            confirmed: figures.confirmed,
            beds: figures.capacity,
            free:
              figures.free < 0
                ? t("capacity.missingBeds", { count: -figures.free })
                : t("capacity.increaseFree", { count: figures.free }),
          },
        )}
      </AlertDescription>
    </Alert>
  )
}
