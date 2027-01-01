import { useTranslation } from "react-i18next"

import { Card } from "@/components/ui/card"
import { cn } from "@/lib/utils"

import type { TermOccupancy } from "@/features/event-overview/api/occupancy"
import { ManageRoomsButton } from "@/features/event-overview/components/Capacity/ManageRoomsButton"
import { TermListRow } from "@/features/event-overview/components/Capacity/TermListRow"

export function TermList({ eventId, terms }: { eventId: string; terms: TermOccupancy[] }) {
  const { t } = useTranslation("eventOverview")
  // The room mode belongs to the term; the women / men columns are there when any term is gendered.
  const isGendered = terms.some((term) => term.byGender !== null)
  // The figure columns shrink so the table fits next to the sidebar at 1024 px; the term keeps 10rem.
  const columns = isGendered
    ? "lg:grid-cols-[minmax(10rem,1fr)_minmax(0,15rem)_minmax(0,15rem)_minmax(0,7.5rem)_3.5rem]"
    : "lg:grid-cols-[minmax(10rem,1fr)_minmax(0,15rem)_minmax(0,7.5rem)_minmax(0,7.5rem)_3.5rem]"

  return (
    <Card className="gap-4 p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h3 className="text-lg font-semibold tracking-tight">{t("capacity.tableTitle")}</h3>
        <ManageRoomsButton eventId={eventId} />
      </div>
      <div>
        <div
          className={cn(
            "hidden h-10 items-center gap-x-4 rounded-md bg-muted px-3 text-xs font-medium text-muted-foreground lg:grid",
            columns,
          )}
        >
          <span>{t("capacity.termColumn")}</span>
          {isGendered ? (
            <>
              <span>{t("capacity.women")}</span>
              <span>{t("capacity.men")}</span>
            </>
          ) : (
            <>
              <span>{t("capacity.occupiedColumn")}</span>
              <span className="text-right">{t("capacity.freeColumn")}</span>
            </>
          )}
          <span className="text-right">{t("capacity.waitlistedColumn")}</span>
          <span />
        </div>
        <ul className="flex flex-col">
          {terms.map((term) => (
            <li
              key={term.id}
              className="border-b border-border last:border-b-0"
            >
              <TermListRow
                eventId={eventId}
                term={term}
                isGendered={isGendered}
                columns={columns}
              />
            </li>
          ))}
        </ul>
      </div>
    </Card>
  )
}
