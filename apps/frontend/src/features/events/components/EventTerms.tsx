import { useState, useSyncExternalStore } from "react"
import { useQuery } from "@tanstack/react-query"
import { Plus } from "lucide-react"
import { useTranslation } from "react-i18next"

import { DateTile } from "@/components/atoms/DateTile"
import { EmptyState } from "@/components/molecules/EmptyState"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { SectionActions, sectionMenuItemClassName } from "@/components/molecules/SectionActions"
import { SectionHeader } from "@/components/molecules/SectionHeader"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { isForbidden } from "@/lib/api-client"
import { formatTermPrice } from "@/lib/money"
import { termDates, termLine, termName } from "@/lib/term-label"
import { cn } from "@/lib/utils"

import { eventQueryOptions } from "@/features/events/api/events"
import { termsQueryOptions, type EventTerm } from "@/features/events/api/terms"
import {
  EventTermDialogs,
  type EventTermDialog,
} from "@/features/events/components/EventTermDialogs"
import { EventTermNotice } from "@/features/events/components/EventTermNotice"
import { MobileTermList } from "@/features/events/components/MobileTermList"
import { MobileTermSelection } from "@/features/events/components/MobileTermSelection"
import { TermActions } from "@/features/events/components/TermActions"
import { TermOccupancy } from "@/features/events/components/TermOccupancy"
import { useTermActionResults } from "@/features/events/hooks/useTermActionResults"
import { isEventSetupIncomplete } from "@/features/events/lib/event-setup"

const MOBILE_TERM_LIST_QUERY = "(width < 48rem)"

const subscribeToMobileTermList = (onChange: () => void) => {
  const query = window.matchMedia?.(MOBILE_TERM_LIST_QUERY)
  query?.addEventListener("change", onChange)
  return () => query?.removeEventListener("change", onChange)
}

// Figma v2: #735 Duplikace · menu ⋯ · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27828-5539 (mobile 27828-5860).
// Figma v2: #735 Hromadná cena · výběr · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27828-7211 (mobile 27828-7577).
// Figma v2: #735 Hromadná cena · uloženo · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27828-8669 (mobile 27828-8991).
export function EventTerms({ eventId }: { eventId: string }) {
  const { t } = useTranslation("events")
  const isMobile = useSyncExternalStore(
    subscribeToMobileTermList,
    () => window.matchMedia?.(MOBILE_TERM_LIST_QUERY).matches ?? false,
    () => false,
  )
  const event = useQuery(eventQueryOptions(eventId))
  const terms = useQuery(termsQueryOptions(eventId))
  const [dialog, setDialog] = useState<EventTermDialog | null>(null)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [isEditing, setIsEditing] = useState(false)
  const {
    notice,
    changedIds,
    clearHighlight,
    recordTermSaved,
    recordBatchSaved,
    recordCancellation,
  } = useTermActionResults()

  const denied = [event.error, terms.error].find(isForbidden)
  const error = denied ?? event.error ?? terms.error
  // A failed reload keeps an open dialog, so what was typed into it is not lost. Without one,
  // nothing more may be written from the stale list.
  if (error && (denied || !dialog || !event.data || !terms.data)) {
    return (
      <ErrorState
        title={t("terms.errorTitle")}
        error={error}
        onRetry={() => {
          void event.refetch()
          void terms.refetch()
        }}
      />
    )
  }
  if (!event.data || !terms.data) return <LoadingState />

  const active = terms.data.filter((term) => !term.cancelledAt)
  const selected = active.filter((term) => selectedIds.includes(term.id)).map((term) => term.id)
  const isSelecting = selected.length > 0
  const isAllSelected = isSelecting && selected.length === active.length
  const selectionState = isAllSelected || (isSelecting ? "indeterminate" : false)
  const selectAll = (checked: boolean | "indeterminate") =>
    setSelectedIds(checked === true ? active.map((term) => term.id) : [])
  const selectTerm = (termId: string, checked: boolean | "indeterminate") => {
    clearHighlight()
    setSelectedIds(
      checked === true ? [...selected, termId] : selected.filter((id) => id !== termId),
    )
  }
  const openTermAction = (kind: "edit" | "duplicate" | "cancel", term: EventTerm) =>
    setDialog({ kind, term })
  const close = () => setDialog(null)
  const finishEditing = () => {
    setSelectedIds([])
    setIsEditing(false)
  }
  return (
    <div className="flex flex-col gap-6">
      <SectionHeader
        isTitleHidden
        title={t("terms.title")}
      />
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        {isMobile && isEditing ? (
          <MobileTermSelection
            total={terms.data.length}
            selectedCount={selected.length}
            selectionState={selectionState}
            canSelect={active.length > 0}
            onSelectAll={selectAll}
          />
        ) : isEditing ? (
          <p
            role="status"
            className="text-sm text-muted-foreground"
          >
            {t("terms.batch.selected", { count: selected.length })}
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">
            {t("terms.batch.total", { count: terms.data.length })}
          </p>
        )}
        {isEditing ? (
          <SectionActions
            secondary={
              <Button
                size="lg"
                variant="outline"
                onClick={finishEditing}
              >
                {t("terms.batch.finishEditing")}
              </Button>
            }
            primary={
              <Button
                size="lg"
                disabled={!isSelecting}
                onClick={() => setDialog({ kind: "price", termIds: selected })}
              >
                {t("terms.batch.changePrice")}
              </Button>
            }
            menu={
              <DropdownMenuItem
                className={sectionMenuItemClassName}
                onSelect={finishEditing}
              >
                {t("terms.batch.finishEditing")}
              </DropdownMenuItem>
            }
          />
        ) : (
          <SectionActions
            secondary={
              <>
                {active.length > 0 ? (
                  <Button
                    size="lg"
                    variant="outline"
                    onClick={() => setIsEditing(true)}
                  >
                    {t("terms.batch.editTerms")}
                  </Button>
                ) : null}
                <Button
                  size="lg"
                  variant="outline"
                  onClick={() => setDialog({ kind: "series" })}
                >
                  <Plus aria-hidden />
                  {t("terms.batch.addSeries")}
                </Button>
              </>
            }
            primary={
              <Button
                size="lg"
                onClick={() => setDialog({ kind: "add" })}
              >
                <Plus aria-hidden />
                {t("terms.add")}
              </Button>
            }
            menu={
              <>
                {active.length > 0 ? (
                  <DropdownMenuItem
                    className={sectionMenuItemClassName}
                    onSelect={() => setIsEditing(true)}
                  >
                    {t("terms.batch.editTerms")}
                  </DropdownMenuItem>
                ) : null}
                <DropdownMenuItem
                  className={sectionMenuItemClassName}
                  onSelect={() => setDialog({ kind: "series" })}
                >
                  {t("terms.batch.addSeries")}
                </DropdownMenuItem>
              </>
            }
          />
        )}
      </div>
      <EventTermNotice
        eventId={eventId}
        notice={notice}
        isPaymentsAvailable={event.data.modules.payments && !isEventSetupIncomplete(event.data)}
      />
      <Card className="block overflow-hidden p-0">
        {terms.data.length === 0 ? (
          <div className="p-6">
            <EmptyState message={t("terms.empty")} />
          </div>
        ) : isMobile ? (
          <MobileTermList
            terms={terms.data}
            selectedIds={selected}
            highlightedIds={isSelecting ? [] : changedIds}
            onSelectTerm={isEditing ? selectTerm : undefined}
            onTermAction={openTermAction}
          />
        ) : (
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
                      disabled={active.length === 0}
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
              {terms.data.map((term) => {
                const isSelected = selected.includes(term.id)
                const isHighlighted = !isSelecting && changedIds.includes(term.id)
                const name = termName(term)
                return (
                  <TableRow
                    key={term.id}
                    data-state={isSelected || isHighlighted ? "selected" : undefined}
                  >
                    {isEditing ? (
                      <TableCell className="pl-3 md:pl-4">
                        <Checkbox
                          aria-label={t("terms.batch.selectTerm", { name: termLine(term) })}
                          checked={isSelected}
                          disabled={Boolean(term.cancelledAt)}
                          onCheckedChange={(checked) => selectTerm(term.id, checked)}
                        />
                      </TableCell>
                    ) : null}
                    <TableCell
                      className={cn("px-1 whitespace-normal md:px-2", !isEditing && "pl-3 md:pl-4")}
                    >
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
                        onAction={openTermAction}
                      />
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        )}
      </Card>

      <EventTermDialogs
        dialog={dialog}
        eventId={eventId}
        isPaymentDateFixed={event.data.isPaymentDateFixed}
        onClose={close}
        onFinishEditing={finishEditing}
        onCancelTerm={(term) => setDialog({ kind: "cancel", term })}
        onTermSaved={recordTermSaved}
        onBatchSaved={recordBatchSaved}
        onCancelled={recordCancellation}
      />
    </div>
  )
}
