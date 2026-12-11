import { useId } from "react"
import { useTranslation } from "react-i18next"

import { EmptyState } from "@/components/molecules/EmptyState"
import { Pagination } from "@/components/molecules/Pagination"
import { Card } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { usePagination } from "@/hooks/usePagination"

import {
  type TermTransportParticipant,
  type TransportSummary,
} from "@/features/transport/api/transport"

import { TermTransportRosterRow } from "./TermTransportRosterRow"

export function TermTransportRosterTable({
  eventId,
  options,
  participants,
  filtered,
  selected,
  highlighted,
  search,
  isSelectable,
  isPending,
  onSelect,
  onChange,
}: {
  eventId: string
  options: TransportSummary[]
  participants: TermTransportParticipant[]
  filtered: TermTransportParticipant[]
  selected: string[]
  highlighted: string[]
  search: string
  isSelectable: boolean
  isPending: boolean
  onSelect: (applicationIds: string[], isChecked: boolean) => void
  onChange: (applicationId: string, transportId: string) => void
}) {
  const { t } = useTranslation("transport")
  const titleId = useId()
  const { pageItems, ...pagination } = usePagination(filtered, search)
  const selectable = filtered
    .filter((participant) => participant.isEditable)
    .map(({ applicationId }) => applicationId)
  const selectedInFilter = selectable.filter((id) => selected.includes(id)).length
  const isEntireFilterSelected = selectable.length > 0 && selectedInFilter === selectable.length
  const unassigned = participants.filter((participant) => !participant.transportId).length
  const selectAllLabel = t("termRoster.selectAll", { count: selectable.length })

  return (
    <Card className="gap-0 overflow-hidden p-0">
      <div className="flex flex-col gap-1 px-4 py-4 lg:flex-row lg:items-center lg:justify-between">
        <h2
          id={titleId}
          className="font-semibold"
        >
          {t("termRoster.confirmed", { count: participants.length })}
        </h2>
        <p className="text-sm text-muted-foreground">
          {t("termRoster.notChosenCount", { count: unassigned })}
        </p>
      </div>
      {filtered.length === 0 ? (
        <EmptyState
          message={t(participants.length === 0 ? "termRoster.noConfirmed" : "noSearchResults")}
        />
      ) : (
        <>
          <Table
            role="table"
            aria-labelledby={titleId}
            className="border-t max-lg:block lg:table-fixed"
          >
            <TableHeader
              role="rowgroup"
              className={selectable.length > 0 && isSelectable ? "max-lg:block" : "max-lg:sr-only"}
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
                    {isSelectable && selectable.length > 0 ? (
                      <Checkbox
                        id={titleId + "-select-all"}
                        aria-label={selectAllLabel}
                        checked={
                          isEntireFilterSelected || (selectedInFilter > 0 && "indeterminate")
                        }
                        disabled={isPending}
                        onCheckedChange={(isChecked) => onSelect(selectable, isChecked === true)}
                      />
                    ) : null}
                    <span className="max-lg:sr-only">{t("termRoster.participant")}</span>
                    {isSelectable && selectable.length > 0 ? (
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
            <TableBody
              role="rowgroup"
              className="max-lg:block"
            >
              {pageItems.map((participant) => (
                <TermTransportRosterRow
                  key={participant.applicationId}
                  eventId={eventId}
                  participant={participant}
                  options={options}
                  isSelectable={isSelectable}
                  isSelected={selected.includes(participant.applicationId)}
                  isHighlighted={highlighted.includes(participant.applicationId)}
                  isPending={isPending}
                  onSelect={(isChecked) => onSelect([participant.applicationId], isChecked)}
                  onChange={(transportId) => onChange(participant.applicationId, transportId)}
                />
              ))}
            </TableBody>
          </Table>
          {pagination.pageCount > 1 ? (
            <div className="border-t p-4">
              <Pagination
                {...pagination}
                onPageChange={pagination.setPage}
              />
            </div>
          ) : null}
        </>
      )}
    </Card>
  )
}
