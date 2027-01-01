import { useTranslation } from "react-i18next"

import { Checkbox } from "@/components/ui/checkbox"
import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { cn } from "@/lib/utils"

import type { EventTerm } from "@/features/events/api/terms"
import type { useTermSelection } from "@/features/events/hooks/useTermSelection"

import { TermTableRow } from "./TermTableRow"

/** The terms from a tablet up; a phone gets MobileTermList. */
export function TermTable({
  terms,
  selection,
  highlightedIds,
  onSelectTerm,
  onTermAction,
}: {
  terms: EventTerm[]
  selection: ReturnType<typeof useTermSelection>
  highlightedIds: string[]
  onSelectTerm: (termId: string, checked: boolean | "indeterminate") => void
  onTermAction: (kind: "edit" | "duplicate" | "cancel", term: EventTerm) => void
}) {
  const { t } = useTranslation("events")
  const { isEditing, selected, selectionState, canSelect, selectAll } = selection
  return (
    <Table
      aria-label={t("terms.title")}
      className="table-fixed"
    >
      <TableHeader>
        <TableRow className="hover:bg-card">
          {isEditing ? (
            <TableHead className="w-10 pl-3 md:w-14 md:pl-4">
              <Checkbox
                aria-label={t("terms.batch.selectAll")}
                checked={selectionState}
                disabled={!canSelect}
                onCheckedChange={selectAll}
              />
            </TableHead>
          ) : null}
          <TableHead
            scope="col"
            className={cn("px-1 md:px-2", !isEditing && "pl-3 md:pl-4")}
          >
            {t("terms.batch.termColumn")}
          </TableHead>
          <TableHead
            scope="col"
            className="w-25 px-1 text-right md:w-28 md:px-2"
          >
            {t("terms.batch.priceColumn")}
          </TableHead>
          <TableHead className="w-10 md:w-14" />
        </TableRow>
      </TableHeader>
      <TableBody>
        {terms.map((term) => (
          <TermTableRow
            key={term.id}
            term={term}
            isEditing={isEditing}
            isSelected={selected.includes(term.id)}
            isHighlighted={highlightedIds.includes(term.id)}
            onSelect={(checked) => onSelectTerm(term.id, checked)}
            onTermAction={onTermAction}
          />
        ))}
      </TableBody>
    </Table>
  )
}
