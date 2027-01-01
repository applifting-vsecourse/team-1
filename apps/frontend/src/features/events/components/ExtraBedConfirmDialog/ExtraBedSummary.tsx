import { useTranslation } from "react-i18next"

import { cn } from "@/lib/utils"

import type { AssignmentRoom } from "@/features/events/api/room-assignments"
import { useAssignmentLabels } from "@/features/events/hooks/useAssignmentLabels"
import { termLine } from "@/features/events/lib/room-assignment-terms"

/** Who goes where; with one term also the term and its beds after the change. */
export function ExtraBedSummary({
  name,
  room,
  term,
}: {
  name: string
  room: AssignmentRoom
  /** Left out when the terms have their own list. */
  term?: { startsOn: string; endsOn: string }
}) {
  const { t } = useTranslation("events")
  const { roomTitle } = useAssignmentLabels()
  const rows: { label: string; value: string; isKey?: boolean }[] = [
    { label: t("extraBedDialog.person"), value: name },
    { label: t("extraBedDialog.room"), value: roomTitle(room) },
    ...(term
      ? [
          { label: t("extraBedDialog.term"), value: termLine(term) },
          {
            label: t("extraBedDialog.bedsAfter"),
            value: t("extraBedDialog.bedsAfterValue", { beds: room.beds }),
            isKey: true,
          },
        ]
      : []),
  ]
  return (
    <dl className="flex flex-col divide-y divide-border rounded-lg border border-border text-sm">
      {rows.map(({ label, value, isKey }) => (
        <div
          key={label}
          className="flex items-start justify-between gap-4 px-4 py-2.5"
        >
          <dt className="text-muted-foreground">{label}</dt>
          <dd className={cn("text-right break-words", isKey ? "font-semibold" : "font-medium")}>
            {value}
          </dd>
        </div>
      ))}
    </dl>
  )
}
