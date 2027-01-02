import { useTranslation } from "react-i18next"

import { Card } from "@/components/ui/card"

import type { AssignmentRoom } from "@/features/events/api/room-assignments"
import { overviewTotals } from "@/features/events/components/RoomsOverview/lib/room-overview"

export function RoomMetrics({ rooms }: { rooms: AssignmentRoom[] }) {
  const { t } = useTranslation("events")
  const totals = overviewTotals(rooms)
  const extraBeds = rooms.reduce((sum, room) => sum + room.extraBeds, 0)
  const metrics = [
    { label: t("roomOverview.rooms"), value: totals.rooms, helper: null },
    {
      label: t("roomOverview.beds"),
      value: totals.beds,
      helper: extraBeds > 0 ? t("roomOverview.includingExtra", { count: extraBeds }) : null,
    },
    { label: t("roomOverview.occupied"), value: totals.occupied, helper: null },
    { label: t("roomOverview.free"), value: totals.free, helper: null },
  ]
  return (
    <dl className="grid grid-cols-2 gap-4 md:grid-cols-4 print:hidden">
      {metrics.map((metric) => (
        <Card
          key={metric.label}
          className="gap-1 px-4 py-4"
        >
          <dt className="text-sm text-muted-foreground">{metric.label}</dt>
          <dd className="text-2xl font-semibold tracking-tight">{metric.value}</dd>
          {metric.helper ? (
            <dd className="text-xs text-muted-foreground">{metric.helper}</dd>
          ) : null}
        </Card>
      ))}
    </dl>
  )
}
