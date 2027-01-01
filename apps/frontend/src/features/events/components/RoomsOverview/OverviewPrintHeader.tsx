import { useTranslation } from "react-i18next"

import { formatDate } from "@/lib/date"
import { termDatesLine } from "@/lib/term-label"
import { cn } from "@/lib/utils"

import type { AssignmentRoom } from "@/features/events/api/room-assignments"
import type { TermRooms } from "@/features/events/api/rooms"
import { overviewTotals } from "@/features/events/components/RoomsOverview/lib/room-overview"

/** The head of the paper: the event, the term and the totals. */
export function OverviewPrintHeader({ term, rooms }: { term: TermRooms; rooms: AssignmentRoom[] }) {
  const { t } = useTranslation("events")
  const totals = overviewTotals(rooms)
  const printFacts = [
    {
      label: t("rooms.termLabel"),
      value: termDatesLine({ ...term, name: term.termName }),
      isWide: true,
    },
    { label: t("roomOverview.rooms"), value: totals.rooms, isWide: false },
    { label: t("roomOverview.beds"), value: totals.beds, isWide: false },
    { label: t("roomOverview.occupied"), value: totals.occupied, isWide: false },
    { label: t("roomOverview.free"), value: totals.free, isWide: false },
  ]
  return (
    <div className="hidden flex-col gap-3 print:flex">
      <div className="flex items-end justify-between gap-4 border-b-2 border-black pb-2">
        <div className="flex flex-col gap-1">
          <p className="text-xs tracking-wide uppercase">{t("roomOverview.viewOverview")}</p>
          <h2 className="text-xl font-semibold">{term.eventName}</h2>
        </div>
        <p className="text-xs">{t("roomOverview.printed", { date: formatDate(new Date()) })}</p>
      </div>
      <dl className="grid grid-cols-6 border border-black">
        {printFacts.map((fact) => (
          <div
            key={fact.label}
            className={cn(
              "flex flex-col gap-1 border-l border-black px-3 py-2 first:border-l-0",
              fact.isWide && "col-span-2",
            )}
          >
            <dt className="text-xs text-black/70">{fact.label}</dt>
            <dd className="text-sm font-semibold">{fact.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
