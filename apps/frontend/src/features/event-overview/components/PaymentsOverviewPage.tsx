import { useState, type ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link, useNavigate } from "@tanstack/react-router"
import { ArrowRight, ChevronRight, Clock, ListChecks, Plus, Search } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { MoneyAmount } from "@/components/atoms/MoneyAmount"
import { Seo } from "@/components/atoms/Seo"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { SectionActions, sectionMenuItemClassName } from "@/components/molecules/SectionActions"
import { SectionHeader } from "@/components/molecules/SectionHeader"
import { ToolbarSelectTrigger } from "@/components/molecules/ToolbarSelectTrigger"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { usePagination } from "@/hooks/usePagination"
import { useRememberedView } from "@/hooks/useRememberedView"
import { applicationPaymentsLink } from "@/lib/application-detail-link"
import { formatDate } from "@/lib/date"
import { opensDetail } from "@/lib/row-click"
import { termDates, termName, termTitle } from "@/lib/term-label"
import { cn } from "@/lib/utils"

import {
  paymentOverviewQueryOptions,
  type PaymentOverviewEntry,
} from "@/features/event-overview/api/paymentOverview"
import { PaymentFiltersSheet } from "@/features/event-overview/components/PaymentFiltersSheet"
import { PaymentListPagination } from "@/features/event-overview/components/PaymentListPagination"
import { PaymentReminderBar } from "@/features/event-overview/components/PaymentReminderBar"
import { PaymentReminderCheckbox } from "@/features/event-overview/components/PaymentReminderCheckbox"
import { PaymentReminderDialog } from "@/features/event-overview/components/PaymentReminderDialog"
import { PaymentsViewNavigation } from "@/features/event-overview/components/PaymentsViewNavigation"
import { RowPaymentEditor } from "@/features/event-overview/components/RowPaymentEditor"
import {
  MAX_REMINDER_SELECTION,
  usePaymentReminderSelection,
} from "@/features/event-overview/hooks/usePaymentReminderSelection"
import { usePaymentsSpreadsheetExport } from "@/features/event-overview/hooks/usePaymentsSpreadsheetExport"
import { getDisplayedPaymentStatus } from "@/features/event-overview/lib/payment-overview-status"
import { paymentSearch } from "@/features/event-overview/lib/payment-search"

type StatusFilter = "ALL" | "DEBT" | "UNPAID" | "PARTIALLY_PAID" | "PAID" | "OVERDUE"
type ReminderFilter = "ALL" | "SENT" | "NOT_SENT"
type ListView = {
  status: StatusFilter
  reminder: ReminderFilter
  search: string
  termId: string
  page: number
}

function matches(entry: PaymentOverviewEntry, status: StatusFilter, reminder: ReminderFilter) {
  const isPaymentMatch =
    status === "ALL" ||
    (status === "DEBT" && entry.amountOwedCzk > 0) ||
    (status === "OVERDUE"
      ? entry.overdue
      : status === "PAID"
        ? ["PAID", "OVERPAID", "NOTHING_DUE"].includes(entry.paymentStatus)
        : entry.paymentStatus === status)
  const isReminderMatch =
    reminder === "ALL" ||
    (reminder === "SENT"
      ? entry.reminderCount > 0 && entry.amountOwedCzk > 0
      : entry.reminderCount === 0)
  return isPaymentMatch && isReminderMatch
}

// Figma (Design system v2): #800 / Platby (row, chevron, row action) · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28045-16842 (360 px: node-id=28045-17214)
// Figma (Design system v2): Payments export · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27789-254586 (360 px: 28024-24620)
// Figma v2: US-45 Všechny platby · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=20544-42470 (360 px: node-id=20544-42849)
export function PaymentsOverviewPage({
  eventId,
  terms,
}: {
  eventId: string
  terms: { id: string; name: string | null; startsOn: string; endsOn: string }[]
}) {
  const { t } = useTranslation("eventOverview")
  const { data, isPending, error, refetch } = useQuery(paymentOverviewQueryOptions(eventId))
  const [{ status, reminder, search, termId, page }, setView] = useRememberedView<ListView>(
    `${eventId}:payments`,
    { status: "ALL", reminder: "ALL", search: "", termId: "ALL", page: 0 },
  )
  // A changed filter starts on the first page.
  const setStatus = (status: StatusFilter) => setView({ status, page: 0 })
  const setReminder = (reminder: ReminderFilter) => setView({ reminder, page: 0 })
  const setSearch = (search: string) => setView({ search, page: 0 })
  const setTermId = (termId: string) => setView({ termId, page: 0 })
  const [editor, setEditor] = useState<PaymentOverviewEntry | null>(null)
  const allEntries = data?.entries ?? []
  const searchFilter = paymentSearch(search, allEntries)
  const entries = allEntries.filter(
    (entry) =>
      matches(entry, status, reminder) &&
      (termId === "ALL" || entry.termId === termId) &&
      searchFilter.matches(entry),
  )
  const spreadsheet = usePaymentsSpreadsheetExport(entries)
  const selection = usePaymentReminderSelection(entries)

  if (isPending || error) {
    return (
      <section className="flex flex-col gap-6">
        <Seo title={t("paymentsOverview.title")} />
        <SectionHeader
          isTitleHidden
          title={t("paymentsOverview.title")}
        />
        <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center">
          <PaymentsViewNavigation
            eventId={eventId}
            view="payments"
          />
        </div>
        {isPending ? (
          <LoadingState />
        ) : (
          <ErrorState
            title={t("paymentsOverview.error")}
            error={error}
            onRetry={() => void refetch()}
          />
        )}
      </section>
    )
  }

  const selectionDebt = entries.reduce((sum, entry) => sum + entry.payableCzk, 0)
  const isFiltered = search !== "" || termId !== "ALL" || status !== "ALL" || reminder !== "ALL"
  // A tile is a shortcut to the same selection through the existing filters.
  const showOnly = (nextStatus: StatusFilter, nextReminder: ReminderFilter) => {
    setSearch("")
    setTermId("ALL")
    setStatus(nextStatus)
    setReminder(nextReminder)
  }
  const clearFilters = () => showOnly("ALL", "ALL")
  const tiles = [
    {
      title: t("paymentsOverview.totalDebt"),
      amount: data.totalDebtCzk,
      detail: t("paymentsOverview.debtors", { count: data.debtorCount }),
    },
    {
      title: t("paymentsOverview.statuses.OVERDUE"),
      amount: data.debtByFilter.OVERDUE.ALL,
      detail: t("paymentsOverview.overdueCount", {
        count: data.entries.filter((entry) => matches(entry, "OVERDUE", "ALL")).length,
      }),
      onSelect: () => showOnly("OVERDUE", "ALL"),
    },
    {
      title: t("paymentsOverview.remindedDebt"),
      amount: data.debtByFilter.ALL.SENT,
      detail: t("paymentsOverview.remindedCount", {
        count: data.entries.filter((entry) => matches(entry, "ALL", "SENT")).length,
      }),
      onSelect: () => showOnly("ALL", "SENT"),
    },
  ]
  // Below lg what is applied shows as removable chips under the search (DESIGN.md, list filters on a phone).
  const selectedTerm = terms.find((term) => term.id === termId)
  const chips = [
    ...(selectedTerm
      ? [{ key: "term", name: termTitle(selectedTerm), clear: () => setTermId("ALL") }]
      : []),
    ...(status === "ALL"
      ? []
      : [
          {
            key: "status",
            name: t(`paymentsOverview.statuses.${status}`),
            clear: () => setStatus("ALL"),
          },
        ]),
    ...(reminder === "ALL"
      ? []
      : [
          {
            key: "reminder",
            name: t(`paymentsOverview.reminders.${reminder}`),
            clear: () => setReminder("ALL"),
          },
        ]),
  ]
  // The term, status and reminder filters: in the toolbar from lg (the name is the field's prefix),
  // in the bottom sheet below lg (the name is a label above the field).
  const filterFields = (isSheet: boolean) => {
    const id = (key: string) => `${isSheet ? "sheet" : "toolbar"}-payment-${key}`
    const field = (
      key: string,
      label: string,
      isAll: boolean,
      select: (trigger: ReactNode) => ReactNode,
    ) =>
      isSheet ? (
        <div
          key={key}
          className="flex flex-col gap-2"
        >
          <Label htmlFor={id(key)}>{label}</Label>
          {select(
            <SelectTrigger
              id={id(key)}
              className="w-full"
            >
              <SelectValue />
            </SelectTrigger>,
          )}
        </div>
      ) : (
        <div key={key}>
          {select(
            <ToolbarSelectTrigger
              id={id(key)}
              label={label}
              isAll={isAll}
            />,
          )}
        </div>
      )
    return [
      field("term", t("paymentsOverview.term"), termId === "ALL", (trigger) => (
        <Select
          value={termId}
          onValueChange={setTermId}
        >
          {trigger}
          <SelectContent>
            <SelectItem value="ALL">{t("applications.allTerms")}</SelectItem>
            {terms.map((term) => (
              <SelectItem
                key={term.id}
                value={term.id}
              >
                {termTitle(term)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )),
      field("status", t("paymentsOverview.statusFilter"), status === "ALL", (trigger) => (
        <Select
          value={status}
          onValueChange={(value) => setStatus(value as StatusFilter)}
        >
          {trigger}
          <SelectContent>
            {(["ALL", "DEBT", "UNPAID", "PARTIALLY_PAID", "PAID", "OVERDUE"] as const).map(
              (value) => (
                <SelectItem
                  key={value}
                  value={value}
                >
                  {t(`paymentsOverview.statuses.${value}`)}
                </SelectItem>
              ),
            )}
          </SelectContent>
        </Select>
      )),
      field("reminders", t("paymentsOverview.reminderFilter"), reminder === "ALL", (trigger) => (
        <Select
          value={reminder}
          onValueChange={(value) => setReminder(value as ReminderFilter)}
        >
          {trigger}
          <SelectContent>
            {(["ALL", "SENT", "NOT_SENT"] as const).map((value) => (
              <SelectItem
                key={value}
                value={value}
              >
                {t(`paymentsOverview.reminders.${value}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )),
    ]
  }
  return (
    <section className="flex flex-col gap-6">
      <Seo title={t("paymentsOverview.title")} />
      <SectionHeader
        isTitleHidden
        title={t("paymentsOverview.title")}
      />
      <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center">
        <PaymentsViewNavigation
          eventId={eventId}
          view="payments"
        />
        <SectionActions
          secondary={
            <>
              {spreadsheet.button}
              <Button
                asChild
                variant="outline"
                size="lg"
              >
                <Link
                  to={ROUTES.organizer.eventCancellationTerms}
                  params={{ eventId }}
                >
                  {t("paymentsOverview.cancellationTerms")}
                </Link>
              </Button>
            </>
          }
          menu={
            <>
              {spreadsheet.menuItem}
              <DropdownMenuItem
                asChild
                className={sectionMenuItemClassName}
              >
                <Link
                  to={ROUTES.organizer.eventCancellationTerms}
                  params={{ eventId }}
                >
                  {t("paymentsOverview.cancellationTerms")}
                </Link>
              </DropdownMenuItem>
            </>
          }
          primary={
            <Button
              asChild
              size="lg"
            >
              <Link
                to={ROUTES.organizer.eventPaymentsImport}
                params={{ eventId }}
              >
                <Plus aria-hidden />
                {t("paymentsOverview.uploadStatement")}
              </Link>
            </Button>
          }
        />
      </div>
      {/* F7: one card, three cells split by grey hairlines (https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27930-126837); a cell with a shortcut
          sets the same filters as the table below. */}
      <div
        aria-label={t("paymentsOverview.overview")}
        role="group"
        className="grid divide-y divide-border rounded-lg border border-border-strong bg-card sm:grid-cols-3 sm:divide-x sm:divide-y-0 nested:border-border"
      >
        {tiles.map((tile) => (
          <div
            key={tile.title}
            className="flex flex-col items-start gap-1 p-5"
          >
            <span className="text-sm text-muted-foreground">{tile.title}</span>
            <MoneyAmount
              amountCzk={tile.amount}
              className="text-2xl font-bold"
            />
            <span className="text-sm text-muted-foreground">{tile.detail}</span>
            {tile.onSelect ? (
              <Button
                type="button"
                variant="link"
                className="h-auto min-h-control p-0"
                aria-label={`${t("paymentsOverview.showInTable")}: ${tile.title}`}
                onClick={tile.onSelect}
              >
                {t("paymentsOverview.showInTable")}
                <ArrowRight aria-hidden />
              </Button>
            ) : null}
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1 lg:flex-none">
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            aria-label={t("paymentsOverview.search")}
            placeholder={t("paymentsOverview.search")}
            className="h-control w-full py-0 pl-control lg:w-72"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <div className="hidden flex-wrap gap-2 lg:flex">{filterFields(false)}</div>
        <PaymentFiltersSheet chips={chips}>{filterFields(true)}</PaymentFiltersSheet>
      </div>
      {selection.selected.length > 0 ? (
        <PaymentReminderBar
          count={selection.selected.length}
          debtCzk={selection.selected.reduce((sum, entry) => sum + entry.amountOwedCzk, 0)}
          onClear={selection.clear}
          isLimited={selection.selected.length >= MAX_REMINDER_SELECTION}
          onSend={selection.openDialog}
        />
      ) : null}
      {selection.isDialogOpen ? (
        <PaymentReminderDialog
          eventId={eventId}
          entries={selection.selected}
          onClose={selection.closeDialog}
          onDone={selection.finish}
        />
      ) : null}
      <div className="flex flex-col gap-4 md:gap-0 md:overflow-hidden md:rounded-lg md:border md:border-border-strong md:bg-card">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 md:px-6 md:py-5">
          <div className="flex flex-wrap items-center gap-x-3">
            <h2
              aria-live="polite"
              className="text-lg font-semibold"
            >
              {t("paymentsOverview.selection", { count: entries.length })}
            </h2>
            {isFiltered ? (
              <Button
                variant="link"
                className="h-auto min-h-control p-0"
                onClick={clearFilters}
              >
                {t("paymentsOverview.clearFilters")}
              </Button>
            ) : null}
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            {allEntries.some((entry) => entry.reminderPending) ? (
              <Button
                variant="outline"
                aria-pressed={selection.isSelecting}
                onClick={selection.toggleSelecting}
              >
                <ListChecks aria-hidden />
                {t(
                  selection.isSelecting
                    ? "paymentReminder.stopSelecting"
                    : "paymentReminder.startSelecting",
                )}
              </Button>
            ) : null}
            <p className="flex items-baseline gap-2 text-sm text-muted-foreground">
              {t("paymentsOverview.selectionDebtLabel")}
              <MoneyAmount
                amountCzk={selectionDebt}
                className="text-base font-semibold text-foreground"
              />
            </p>
          </div>
        </div>
        {entries.length === 0 ? (
          <p className="py-8 text-center text-muted-foreground md:border-t md:px-6">
            {t(
              data.entries.length === 0
                ? "paymentsOverview.noApplications"
                : "paymentsOverview.empty",
            )}
          </p>
        ) : (
          <PaymentEntries
            entries={entries}
            eventId={eventId}
            selection={selection}
            page={page}
            onPageChange={(next) => setView({ page: next })}
            onRecord={setEditor}
          />
        )}
      </div>
      {editor ? (
        <RowPaymentEditor
          applicationId={editor.applicationId}
          termId={editor.termId}
          type={editor.amountOwedCzk < 0 ? "refund" : "payment"}
          onClose={() => setEditor(null)}
          onStale={refetch}
        />
      ) : null}
    </section>
  )
}

function PaymentEntries({
  entries,
  eventId,
  page,
  onPageChange,
  onRecord,
  selection,
}: {
  entries: PaymentOverviewEntry[]
  eventId: string
  page: number
  onPageChange: (page: number) => void
  onRecord: (entry: PaymentOverviewEntry) => void
  selection: ReturnType<typeof usePaymentReminderSelection>
}) {
  const { pending, isSelecting, selectedIds, select: onSelect } = selection
  // "Select all" picks only terms never reminded, so the next batch is the rest, not a repeat;
  // a repeat is chosen row by row.
  const unsent = pending.filter((entry) => !entry.lastReminderAt)
  const { t } = useTranslation("eventOverview")
  const { pageItems, ...pagination } = usePagination(entries, "", undefined, {
    page,
    setPage: onPageChange,
  })
  return (
    <>
      <Table className="block w-full md:table">
        <caption className="sr-only">{t("paymentsOverview.list")}</caption>
        <TableHeader className="sr-only md:not-sr-only md:table-header-group">
          <TableRow>
            <TableHead className="h-12 px-4 md:pl-6">
              <div className="flex items-center gap-4">
                {isSelecting && unsent.length > 0 ? (
                  <Checkbox
                    aria-label={t("paymentReminder.selectAll")}
                    checked={
                      unsent.every((entry) => selectedIds.has(entry.applicationTermId))
                        ? true
                        : unsent.some((entry) => selectedIds.has(entry.applicationTermId))
                          ? "indeterminate"
                          : false
                    }
                    onCheckedChange={(checked) =>
                      onSelect(
                        checked === true
                          ? new Set(
                              unsent
                                .slice(0, MAX_REMINDER_SELECTION)
                                .map((entry) => entry.applicationTermId),
                            )
                          : new Set(),
                      )
                    }
                  />
                ) : null}
                {t("paymentsOverview.participant")}
              </div>
            </TableHead>
            <TableHead className="px-3 xl:px-4">{t("paymentsOverview.term")}</TableHead>
            <TableHead className="px-3 xl:px-4">{t("paymentsOverview.statusFilter")}</TableHead>
            <TableHead className="px-3 text-right xl:px-4">{t("paymentsOverview.debt")}</TableHead>
            <TableHead className="px-3 whitespace-normal xl:px-4">
              {t("paymentsOverview.dueAndReminders")}
            </TableHead>
            <TableHead className="px-3 xl:px-4">
              <span className="sr-only">{t("paymentsOverview.detail")}</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody className="grid gap-4 md:table-row-group">
          {pageItems.map((entry) => (
            <PaymentOverviewRow
              key={entry.termId + entry.applicationId}
              entry={entry}
              eventId={eventId}
              isSelecting={isSelecting}
              isSelected={selectedIds.has(entry.applicationTermId)}
              isLimitReached={selectedIds.size >= MAX_REMINDER_SELECTION}
              onRecord={() => onRecord(entry)}
              onToggle={(isSelected) => {
                const next = new Set(selectedIds)
                if (isSelected && next.size >= MAX_REMINDER_SELECTION) return
                if (isSelected) next.add(entry.applicationTermId)
                else next.delete(entry.applicationTermId)
                onSelect(next)
              }}
            />
          ))}
        </TableBody>
      </Table>
      <PaymentListPagination
        {...pagination}
        onPageChange={pagination.setPage}
      />
    </>
  )
}

const STATUS_BADGE = {
  PAID: "success",
  PARTIALLY_PAID: "attention",
  UNPAID: "critical",
} as const

function PaymentOverviewRow({
  entry,
  eventId,
  isSelecting,
  isSelected,
  isLimitReached,
  onToggle,
  onRecord,
}: {
  entry: PaymentOverviewEntry
  eventId: string
  isSelecting: boolean
  isSelected: boolean
  /** The pick holds what one send takes; only unticking is left. */
  isLimitReached: boolean
  onToggle: (isSelected: boolean) => void
  onRecord: () => void
}) {
  const { t } = useTranslation("eventOverview")
  const navigate = useNavigate()
  const status = getDisplayedPaymentStatus(entry)
  const name = termName({ name: entry.termName })
  const detail = applicationPaymentsLink(eventId, entry.applicationId, "payments")
  // The next step the row offers: record what is owed, or return what is over.
  const action =
    entry.amountOwedCzk > 0
      ? t("payment.record")
      : entry.amountOwedCzk < 0
        ? t("payment.returnOverpayment")
        : null
  return (
    <TableRow
      onClick={(event) => {
        // While picking rows for a reminder a stray click must not leave the pick.
        if (!isSelecting && opensDetail(event)) void navigate(detail)
      }}
      className={cn(
        "relative grid gap-4 rounded-lg border bg-card p-4 max-md:last:border-b md:table-row md:rounded-none md:border-x-0 md:border-t-0 md:p-0",
        !isSelecting && "cursor-pointer",
        isSelected && "bg-accent",
      )}
    >
      <TableCell className="p-0 whitespace-normal max-md:pr-8 md:py-4 md:pr-3 md:pl-6 xl:pr-4">
        <div className="flex items-start gap-4">
          {isSelecting ? (
            <PaymentReminderCheckbox
              entry={entry}
              isSelected={isSelected}
              isLimitReached={isLimitReached}
              onToggle={onToggle}
            />
          ) : null}
          <div>
            <Link
              {...detail}
              className="text-2xl font-bold hover:underline md:text-sm md:font-semibold"
            >
              {entry.firstName} {entry.lastName}
            </Link>
            <ChevronRight
              aria-hidden
              className="absolute top-4 right-4 size-5 md:hidden"
            />
            {entry.applicationNumber !== undefined && (
              <span className="hidden text-sm font-normal text-muted-foreground md:block">
                #{entry.applicationNumber}
              </span>
            )}
            <span className="block text-sm font-normal text-muted-foreground md:hidden">
              {t("paymentsOverview.symbol", { value: entry.variableSymbol })}
            </span>
          </div>
        </div>
      </TableCell>
      <TableCell className="p-0 whitespace-normal md:px-3 md:py-4 md:text-sm md:text-muted-foreground xl:px-4">
        {name ? (
          <>
            <span className="md:block">{name}</span>
            <span className="md:hidden"> · </span>
          </>
        ) : null}
        <span className="md:block">
          {termDates({ startsOn: entry.startsOn, endsOn: entry.endsOn })}
        </span>
      </TableCell>
      <TableCell className="p-0 whitespace-normal md:px-3 md:py-4 xl:px-4">
        <div className="flex flex-wrap gap-2">
          <Badge variant={STATUS_BADGE[status]}>{t(`paymentsOverview.statuses.${status}`)}</Badge>
          {entry.overdue ? (
            <Badge variant="critical">
              <Clock aria-hidden />
              {t("paymentsOverview.statuses.OVERDUE")}
            </Badge>
          ) : null}
        </div>
      </TableCell>
      <TableCell className="flex items-center justify-between gap-2 p-0 whitespace-normal md:table-cell md:px-3 md:py-4 md:text-right md:text-sm xl:px-4">
        {entry.amountOwedCzk >= 0 && (
          <span className="text-sm font-medium text-foreground md:hidden">
            {t("paymentsOverview.toPay")}
          </span>
        )}
        {entry.amountOwedCzk < 0 ? (
          <span>
            {t("paymentsOverview.overpayment")} <MoneyAmount amountCzk={-entry.amountOwedCzk} />
          </span>
        ) : (
          <MoneyAmount
            amountCzk={entry.amountOwedCzk}
            className="text-2xl font-medium md:text-sm md:font-normal"
          />
        )}
      </TableCell>
      <TableCell className="flex flex-col gap-4 p-0 whitespace-normal md:table-cell md:px-3 md:py-4 md:text-sm xl:px-4">
        <span>
          <span className="md:hidden">{t("paymentsOverview.dueOn")} </span>
          {formatDate(entry.paymentDueAt)}
        </span>
        <span className="md:block md:text-muted-foreground">
          {entry.lastReminderDeliveredAt
            ? t("paymentReminder.sentOn", { date: formatDate(entry.lastReminderDeliveredAt) })
            : entry.lastReminderAt
              ? t("paymentReminder.queued")
              : entry.reminderDisabled
                ? t("paymentReminder.disabled")
                : "—"}
        </span>
        <span className="md:hidden">
          {t("termPayment.variableSymbol", { ns: "common" })} {entry.variableSymbol}
        </span>
      </TableCell>
      <TableCell className={cn("p-0 md:py-2 md:pr-6 md:pl-3 xl:pl-4", !action && "max-md:hidden")}>
        <div className="flex items-center gap-2 md:justify-end">
          {action ? (
            <Button
              variant="outline"
              size="sm"
              className="max-md:min-h-control"
              aria-label={`${action} ${entry.firstName} ${entry.lastName}`}
              onClick={onRecord}
            >
              {action}
            </Button>
          ) : null}
          <ChevronRight
            aria-hidden
            className="size-5 shrink-0 max-md:hidden"
          />
        </div>
      </TableCell>
    </TableRow>
  )
}
