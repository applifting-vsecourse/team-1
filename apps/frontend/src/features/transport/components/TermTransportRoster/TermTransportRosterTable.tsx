import { useId } from "react"
import { useTranslation } from "react-i18next"

import { EmptyState } from "@/components/molecules/EmptyState"
import { Pagination } from "@/components/molecules/Pagination"
import { Card } from "@/components/ui/card"
import { Table, TableBody } from "@/components/ui/table"
import { usePagination } from "@/hooks/usePagination"

import {
  type TermTransportParticipant,
  type TransportSummary,
} from "@/features/transport/api/transport"

import { TermTransportRosterHeader } from "./TermTransportRosterHeader"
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
  const unassigned = participants.filter((participant) => !participant.transportId).length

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
            <TermTransportRosterHeader
              titleId={titleId}
              selectable={selectable}
              selected={selected}
              isSelectable={isSelectable}
              isPending={isPending}
              onSelect={onSelect}
            />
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
