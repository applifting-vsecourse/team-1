import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { Ban, Info, MoreHorizontal, Pencil, Plus } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { CapacityProgress } from "@/components/atoms/CapacityProgress"
import { DateTile } from "@/components/atoms/DateTile"
import { EmptyState } from "@/components/molecules/EmptyState"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { SectionActions, sectionMenuItemClassName } from "@/components/molecules/SectionActions"
import { SectionHeader } from "@/components/molecules/SectionHeader"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatTermPrice } from "@/lib/money"
import { notify } from "@/lib/notify"
import { termDates, termLine, termName, termTitle } from "@/lib/term-label"
import { cn } from "@/lib/utils"

import { eventQueryOptions } from "@/features/events/api/events"
import { termsQueryOptions, type EventTerm } from "@/features/events/api/terms"
import { BatchTermDialog, type BatchTermAction } from "@/features/events/components/BatchTermDialog"
import { CancelTermDialog } from "@/features/events/components/CancelTermDialog"
import { TermFormDialog } from "@/features/events/components/TermFormDialog"
import { isEventSetupIncomplete } from "@/features/events/lib/event-setup"

type Dialog =
  | { kind: "add" }
  | { kind: "edit"; term: EventTerm }
  | { kind: "cancel"; term: EventTerm }
  | BatchTermAction

type Change = { kind: "added" | "edited"; term: EventTerm }

/** What the cancellation of a term just did. */
type CancelResult = { kind: "cancelled"; term: EventTerm; cancelledApplications: number }
type TermNotice = CancelResult | { kind: "price"; count: number }

// Figma v2: #735 Duplikace · menu ⋯ · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27828-5539 (mobile 27828-5860).
// Figma v2: #735 Hromadná cena · výběr · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27828-7211 (mobile 27828-7577).
// Figma v2: #735 Hromadná cena · uloženo · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27828-8669 (mobile 27828-8991).
export function EventTerms({ eventId }: { eventId: string }) {
  const { t } = useTranslation("events")
  const event = useQuery(eventQueryOptions(eventId))
  const terms = useQuery(termsQueryOptions(eventId))
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const [selectedIds, setSelectedIds] = useState<string[]>([])
  const [changedIds, setChangedIds] = useState<string[]>([])
  const [isEditing, setIsEditing] = useState(false)
  const [notice, setNotice] = useState<TermNotice | null>(null)

  const error = event.error ?? terms.error
  if (error) {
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
  const close = () => setDialog(null)
  const finishEditing = () => {
    setSelectedIds([])
    setIsEditing(false)
  }
  const finish = ({ kind, term }: Change) => {
    const hasPriceChanged = dialog?.kind === "edit" && dialog.term.priceCzk !== term.priceCzk
    if (hasPriceChanged) {
      setChangedIds([])
      setNotice({ kind: "price", count: 1 })
    } else {
      notify.success(t(`terms.notice.${kind}`, { name: termTitle(term) }))
      setChangedIds([term.id])
      setNotice(null)
    }
    close()
  }

  return (
    <div className="flex flex-col gap-6">
      <SectionHeader
        isTitleHidden
        title={t("terms.title")}
      />
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        {isEditing ? (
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
                    <Pencil aria-hidden />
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
                    <Pencil aria-hidden />
                    {t("terms.batch.editTerms")}
                  </DropdownMenuItem>
                ) : null}
                <DropdownMenuItem
                  className={sectionMenuItemClassName}
                  onSelect={() => setDialog({ kind: "series" })}
                >
                  <Plus aria-hidden />
                  {t("terms.batch.addSeries")}
                </DropdownMenuItem>
              </>
            }
          />
        )}
      </div>
      {notice?.kind === "price" ? (
        <Alert>
          <Info aria-hidden />
          <AlertTitle>{t("terms.batch.priceChanged", { count: notice.count })}</AlertTitle>
        </Alert>
      ) : null}
      {notice?.kind === "cancelled" ? (
        <CancelledResult
          eventId={eventId}
          result={notice}
          isPaymentsAvailable={!isEventSetupIncomplete(event.data)}
        />
      ) : null}
      <Card className="block overflow-hidden p-0">
        {terms.data.length === 0 ? (
          <div className="p-6">
            <EmptyState message={t("terms.empty")} />
          </div>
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
                          onCheckedChange={(checked) => {
                            setChangedIds([])
                            setSelectedIds(
                              checked === true
                                ? [...selected, term.id]
                                : selected.filter((id) => id !== term.id),
                            )
                          }}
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
                        onEdit={() => setDialog({ kind: "edit", term })}
                        onDuplicate={() => setDialog({ kind: "duplicate", term })}
                        onCancel={() => setDialog({ kind: "cancel", term })}
                      />
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        )}
      </Card>

      {dialog?.kind === "series" || dialog?.kind === "duplicate" || dialog?.kind === "price" ? (
        <BatchTermDialog
          action={dialog}
          eventId={eventId}
          onClose={close}
          onSaved={(ids, count) => {
            if (dialog.kind === "price") {
              setChangedIds([])
              setNotice({ kind: "price", count })
            } else {
              const message =
                dialog.kind === "series"
                  ? t("terms.batch.seriesCreated", { count })
                  : t("terms.batch.duplicateCreated")
              notify.success(message)
              setChangedIds(ids)
              setNotice(null)
            }
            finishEditing()
            close()
          }}
        />
      ) : null}
      {dialog?.kind === "add" || dialog?.kind === "edit" ? (
        <TermFormDialog
          eventId={eventId}
          term={dialog.kind === "edit" ? dialog.term : null}
          onClose={close}
          onSaved={(kind, saved) => finish({ kind, term: saved })}
          onCancelTerm={(term) => setDialog({ kind: "cancel", term })}
        />
      ) : null}
      {dialog?.kind === "cancel" ? (
        <CancelTermDialog
          eventId={eventId}
          term={dialog.term}
          onClose={close}
          onCancelled={(term, cancelledApplications) => {
            setChangedIds([])
            setNotice({ kind: "cancelled", term, cancelledApplications })
            close()
          }}
        />
      ) : null}
    </div>
  )
}

function TermActions({
  term,
  onEdit,
  onDuplicate,
  onCancel,
}: {
  term: EventTerm
  onEdit: () => void
  onDuplicate: () => void
  onCancel: () => void
}) {
  const { t } = useTranslation("events")
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-sm"
          disabled={Boolean(term.cancelledAt)}
          aria-label={t("terms.actions", { name: termTitle(term) })}
        >
          <MoreHorizontal aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={onEdit}>
          <Pencil aria-hidden />
          {t("terms.edit")}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={onDuplicate}>{t("terms.batch.duplicate")}</DropdownMenuItem>
        <DropdownMenuItem
          variant="destructive"
          onSelect={onCancel}
        >
          <Ban aria-hidden />
          {t("terms.cancel")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** Confirmed of the event's beds, with a bar as on the event cards; a dash until there are rooms. */
function TermOccupancy({ term }: { term: EventTerm }) {
  const { t } = useTranslation("events")
  const label =
    term.capacity > 0
      ? t("terms.occupancy", { confirmed: term.confirmedCount, capacity: term.capacity })
      : t("list.noCapacity")

  return (
    <div className="flex w-full max-w-36 flex-col items-start gap-1 md:ml-auto">
      <span
        className={cn(
          "text-xs font-medium tabular-nums md:text-sm",
          term.confirmedCount > term.capacity && "text-destructive",
        )}
      >
        {label}
      </span>
      {term.capacity > 0 ? (
        <CapacityProgress
          confirmed={term.confirmedCount}
          capacity={term.capacity}
          label={label}
          className="h-1 w-full"
        />
      ) : null}
    </div>
  )
}

/** What the cancellation did, and the way to the payments the organizer refunds by hand. */
// Figma (Design system v2): US-131 Termín byl zrušen · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=22437-88251 (mobile 22437-88328)
function CancelledResult({
  eventId,
  result,
  isPaymentsAvailable,
}: {
  eventId: string
  result: CancelResult
  isPaymentsAvailable: boolean
}) {
  const { t } = useTranslation("events")
  return (
    <Alert>
      <Info aria-hidden />
      <AlertTitle>{t("terms.cancelledResult.title")}</AlertTitle>
      <AlertDescription>
        <p className="font-medium text-foreground">{termLine(result.term)}</p>
        <p>{t("terms.cancelledResult.applications", { count: result.cancelledApplications })}</p>
        {result.cancelledApplications > 0 ? <p>{t("terms.cancelledResult.emails")}</p> : null}
        <p>{t("terms.cancelledResult.unchanged")}</p>
        {isPaymentsAvailable ? (
          <>
            <p>{t("terms.cancelledResult.refunds")}</p>
            <Button
              asChild
              variant="outline"
              size="lg"
              className="mt-2"
            >
              <Link
                to={ROUTES.organizer.eventPayments}
                params={{ eventId }}
              >
                {t("terms.cancelledResult.payments")}
              </Link>
            </Button>
          </>
        ) : null}
      </AlertDescription>
    </Alert>
  )
}
