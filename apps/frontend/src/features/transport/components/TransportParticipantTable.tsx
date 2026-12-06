import { useId, useState } from "react"
import { useTranslation } from "react-i18next"

import { EmptyState } from "@/components/molecules/EmptyState"
import { Pagination } from "@/components/molecules/Pagination"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { usePagination } from "@/hooks/usePagination"

import type { TransportParticipant } from "@/features/transport/api/transport"

import { TransportParticipantContact } from "./TransportParticipantContact"

// Figma: US-65 Účastníci · Vlastní doprava · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=21206-64991 (360 px: 21206-65212)
export function TransportParticipantTable({
  participants,
  summary,
  resetKey,
}: {
  participants: TransportParticipant[]
  summary: string
  resetKey: string
}) {
  const { t } = useTranslation("transport")
  const tableId = useId()
  const { pageItems, ...pagination } = usePagination(participants, resetKey)
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set())
  const isEntireListExpanded = participants.every(({ applicationId }) =>
    expandedIds.has(applicationId),
  )
  const changeExpanded = (ids: string[], shouldExpand: boolean) => {
    setExpandedIds((current) => {
      const next = new Set(current)
      for (const id of ids) {
        if (shouldExpand) next.add(id)
        else next.delete(id)
      }
      return next
    })
  }

  return (
    <Card className="gap-0 overflow-hidden p-0">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
        <h2
          id={tableId + "-summary"}
          aria-live="polite"
          className="font-semibold wrap-anywhere"
        >
          {summary}
        </h2>
        {participants.length > 0 && (
          <Button
            type="button"
            variant="outline"
            size="lg"
            aria-controls={tableId}
            onClick={() =>
              changeExpanded(
                participants.map(({ applicationId }) => applicationId),
                !isEntireListExpanded,
              )
            }
          >
            {t(isEntireListExpanded ? "collapseAllContacts" : "expandAllContacts")}
          </Button>
        )}
      </div>
      {participants.length === 0 ? (
        <EmptyState message={t("noSearchResults")} />
      ) : (
        <>
          <Table
            id={tableId}
            aria-labelledby={tableId + "-summary"}
            className="table-fixed border-t"
          >
            <TableHeader>
              <TableRow>
                <TableHead
                  scope="col"
                  className="w-2/5 ps-4"
                >
                  {t("stay.name")}
                </TableHead>
                <TableHead
                  scope="col"
                  className="pe-4 whitespace-normal"
                >
                  {t("contactColumn")}
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pageItems.map((participant) => (
                <TableRow key={participant.applicationId}>
                  <TableCell className="py-2 ps-4 font-semibold wrap-anywhere whitespace-normal">
                    {participant.name}
                  </TableCell>
                  <TableCell className="py-2 pe-4">
                    <TransportParticipantContact
                      participant={participant}
                      isExpanded={expandedIds.has(participant.applicationId)}
                      onToggle={(shouldExpand) =>
                        changeExpanded([participant.applicationId], shouldExpand)
                      }
                    />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {pagination.pageCount > 1 && (
            <div className="border-t p-4">
              <Pagination
                {...pagination}
                onPageChange={pagination.setPage}
              />
            </div>
          )}
        </>
      )}
    </Card>
  )
}
