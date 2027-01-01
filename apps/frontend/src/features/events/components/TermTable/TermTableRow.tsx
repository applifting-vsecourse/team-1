import { useTranslation } from "react-i18next"

import { DateTile } from "@/components/atoms/DateTile"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { TableCell, TableRow } from "@/components/ui/table"
import { formatTermPrice } from "@/lib/money"
import { termDates, termLine, termName } from "@/lib/term-label"
import { cn } from "@/lib/utils"

import type { EventTerm } from "@/features/events/api/terms"
import { TermActions } from "@/features/events/components/TermActions"
import { TermOccupancy } from "@/features/events/components/TermOccupancy"

export function TermTableRow({
  term,
  isEditing,
  isSelected,
  isHighlighted,
  onSelect,
  onTermAction,
}: {
  term: EventTerm
  isEditing: boolean
  isSelected: boolean
  isHighlighted: boolean
  onSelect: (checked: boolean | "indeterminate") => void
  onTermAction: (kind: "edit" | "duplicate" | "cancel", term: EventTerm) => void
}) {
  const { t } = useTranslation("events")
  const name = termName(term)
  return (
    <TableRow data-state={isSelected || isHighlighted ? "selected" : undefined}>
      {isEditing ? (
        <TableCell className="pl-3 md:pl-4">
          <Checkbox
            aria-label={t("terms.batch.selectTerm", { name: termLine(term) })}
            checked={isSelected}
            disabled={Boolean(term.cancelledAt)}
            onCheckedChange={onSelect}
          />
        </TableCell>
      ) : null}
      <TableCell className={cn("px-1 whitespace-normal md:px-2", !isEditing && "pl-3 md:pl-4")}>
        <div className="flex items-start gap-2 md:items-center md:gap-4">
          <DateTile
            date={term.startsOn}
            className="max-sm:w-9"
          />
          <div className="flex min-w-0 flex-1 flex-col items-start gap-1 wrap-anywhere md:flex-row md:items-center md:gap-3">
            <div className="flex min-w-0 flex-col">
              <span>{termDates(term)}</span>
              {name ? <span className="font-medium">{name}</span> : null}
            </div>
            {term.cancelledAt ? (
              <Badge variant="inactive">{t("terms.batch.cancelled")}</Badge>
            ) : (
              <TermOccupancy term={term} />
            )}
          </div>
        </div>
      </TableCell>
      <TableCell className="px-1 text-right tabular-nums md:px-2">
        {formatTermPrice(term.priceCzk)}
      </TableCell>
      <TableCell className="px-0 text-center">
        <TermActions
          term={term}
          onAction={onTermAction}
        />
      </TableCell>
    </TableRow>
  )
}
