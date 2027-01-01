import { useTranslation } from "react-i18next"

import { Checkbox } from "@/components/ui/checkbox"
import { TableHead, TableHeader, TableRow } from "@/components/ui/table"

type TermTransportRosterHeaderProps = {
  /** Prefix of the ids of the select-all checkbox. */
  titleId: string
  /** The participants of the current filter whose transport may still change. */
  selectable: string[]
  selected: string[]
  isSelectable: boolean
  isPending: boolean
  onSelect: (applicationIds: string[], isChecked: boolean) => void
}

export function TermTransportRosterHeader({
  titleId,
  selectable,
  selected,
  isSelectable,
  isPending,
  onSelect,
}: TermTransportRosterHeaderProps) {
  const { t } = useTranslation("transport")
  const selectedInFilter = selectable.filter((id) => selected.includes(id)).length
  const isEntireFilterSelected = selectable.length > 0 && selectedInFilter === selectable.length
  const hasSelectAll = isSelectable && selectable.length > 0
  const selectAllLabel = t("termRoster.selectAll", { count: selectable.length })

  return (
    <TableHeader
      role="rowgroup"
      className={hasSelectAll ? "max-lg:block" : "max-lg:sr-only"}
    >
      <TableRow
        role="row"
        className="max-lg:block"
      >
        <TableHead
          role="columnheader"
          scope="col"
          className="w-1/4 ps-4 max-lg:block max-lg:h-auto max-lg:w-full max-lg:p-4"
        >
          <div className="flex items-center gap-3">
            {hasSelectAll ? (
              <Checkbox
                id={titleId + "-select-all"}
                aria-label={selectAllLabel}
                checked={isEntireFilterSelected || (selectedInFilter > 0 && "indeterminate")}
                disabled={isPending}
                onCheckedChange={(isChecked) => onSelect(selectable, isChecked === true)}
              />
            ) : null}
            <span className="max-lg:sr-only">{t("termRoster.participant")}</span>
            {hasSelectAll ? (
              <label
                htmlFor={titleId + "-select-all"}
                className="whitespace-normal lg:hidden"
              >
                {selectAllLabel}
              </label>
            ) : null}
          </div>
        </TableHead>
        <TableHead
          role="columnheader"
          scope="col"
          className="w-[30%] max-lg:sr-only"
        >
          {t("title")}
        </TableHead>
        <TableHead
          role="columnheader"
          scope="col"
          className="max-lg:sr-only"
        >
          {t("departureColumn")}
        </TableHead>
        <TableHead
          role="columnheader"
          scope="col"
          className="w-12 max-lg:sr-only"
        >
          <span className="sr-only">{t("actionsColumn")}</span>
        </TableHead>
      </TableRow>
    </TableHeader>
  )
}
