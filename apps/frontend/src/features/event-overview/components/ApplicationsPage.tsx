import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Link, useNavigate } from "@tanstack/react-router"
import { BedDouble, FilterX, Plus, Printer, Search } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { MoneyAmount } from "@/components/atoms/MoneyAmount"
import { Seo } from "@/components/atoms/Seo"
import { ErrorState } from "@/components/molecules/ErrorState"
import { ListSkeleton } from "@/components/molecules/ListSkeleton"
import { Pagination } from "@/components/molecules/Pagination"
import { PrintChecklist } from "@/components/molecules/PrintChecklist"
import { SectionActions, sectionMenuItemClassName } from "@/components/molecules/SectionActions"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { useConnectionFeedback } from "@/hooks/useConnectionFeedback"
import { PAGE_SIZE } from "@/hooks/usePagination"
import { formatDateRange } from "@/lib/date"
import { useEventModules } from "@/lib/event-modules"
import { notify } from "@/lib/notify"
import { opensDetail } from "@/lib/row-click"

import {
  applicationsQueryOptions,
  type ListedApplication,
} from "@/features/event-overview/api/applications"
import type { BulkEvaluationResult } from "@/features/event-overview/api/bulkEvaluation"
import { occupancyQueryOptions, type TermOccupancy } from "@/features/event-overview/api/occupancy"
import { overviewKeys } from "@/features/event-overview/api/queryKeys"
import { ApplicationCards } from "@/features/event-overview/components/ApplicationCards"
import { ApplicationFilters } from "@/features/event-overview/components/ApplicationFilters"
import { ApplicationIdentity } from "@/features/event-overview/components/ApplicationIdentity"
import { ApplicationListRow } from "@/features/event-overview/components/ApplicationListRow"
import { ApplicationPaymentStatus } from "@/features/event-overview/components/ApplicationPaymentStatus"
import { ApplicationPrintTermDialog } from "@/features/event-overview/components/ApplicationPrintTermDialog"
import { ApplicationSelectRow } from "@/features/event-overview/components/ApplicationSelectRow"
import { ApplicationTerms } from "@/features/event-overview/components/ApplicationTerms"
import { ApplicationViews } from "@/features/event-overview/components/ApplicationViews"
import { BulkDecisionDialog } from "@/features/event-overview/components/BulkDecisionDialog"
import { BulkEvaluateDialog } from "@/features/event-overview/components/BulkEvaluateDialog"
import { BulkSelectionBar } from "@/features/event-overview/components/BulkSelectionBar"
import { ChangeRequestsPanel } from "@/features/event-overview/components/ChangeRequestsPanel"
import { SubstituteHistory } from "@/features/event-overview/components/SubstituteHistory"
import {
  SubstitutesPanel,
  type SubstituteTaken as SubstituteTakenData,
} from "@/features/event-overview/components/SubstitutesPanel"
import { SubstituteTaken } from "@/features/event-overview/components/SubstituteTaken"
import { UnfinishedEvent } from "@/features/event-overview/components/UnfinishedEvent"
import { useApplicationPrint } from "@/features/event-overview/hooks/useApplicationPrint"
import { useApplicationsSpreadsheetExport } from "@/features/event-overview/hooks/useApplicationsSpreadsheetExport"
import type { ApplicationsSearch } from "@/features/event-overview/lib/applications-search"

const mobileLayout = () => window.matchMedia?.("(width < 48rem)")
function subscribeToLayout(onChange: () => void) {
  const media = mobileLayout()
  media?.addEventListener("change", onChange)
  return () => media?.removeEventListener("change", onChange)
}
const isMobileLayout = () => mobileLayout()?.matches ?? false

// Figma (Design system v2): Applications export · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27789-249309 (360 px: 27789-249557)
// Figma v2: Přihlášky · Seznam přihlášek · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28045-16217 (360 px: 28045-16614)
// Figma v2: US-30 Pořadník · Dámská skupina · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=19316-26503 (mobile 19316-26798)
// Figma v2: US-103 view chips + queue (ApplicationViews, ApplicationQueue) · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=15765-4897 (mobile 15765-5018)
// Figma (Design system v2): #55 Přihlášky · Vytisknout seznam termínu · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27789-250131 (360 px: 27789-250379)
export function ApplicationsPage({
  eventId,
  eventName,
  isAutomatic = false,
  filters: search,
  onFiltersChange,
}: {
  eventId: string
  eventName?: string
  isAutomatic?: boolean
  filters: ApplicationsSearch
  /** `isPush`: a new history entry (turning the page); filters replace the current one. */
  onFiltersChange: (filters: ApplicationsSearch, options?: { isPush?: boolean }) => void
}) {
  // The page is in the URL (1-based, absent for the first), apart from the filters: changing a
  // filter builds the next search from `filters`, so it drops the page and returns to the first.
  const { page: urlPage, ...filters } = search
  const isMobile = useSyncExternalStore(subscribeToLayout, isMobileLayout)
  useConnectionFeedback()
  const { t } = useTranslation("eventOverview")
  const searchInput = useRef<HTMLInputElement>(null)
  const navigate = useNavigate()
  useEffect(() => {
    if (searchInput.current) searchInput.current.value = filters.q ?? ""
  }, [filters.q])
  const isQueue = filters.status === "TO_EVALUATE"
  const query = useQuery(applicationsQueryOptions(eventId, filters))
  const { payments: hasPayments } = useEventModules(eventId)
  const client = useQueryClient()
  const occupancy = useQuery(occupancyQueryOptions(eventId))
  const print = useApplicationPrint({ eventId, eventName, occupancy, filteredTermId: filters.term })
  const printActionRef = useRef<HTMLButtonElement>(null)
  const actionsRef = useRef<HTMLDivElement>(null)
  const printActionLabel = t(
    print.isPreparing ? "printChecklist.preparing" : "printChecklist.action",
  )
  const page = (urlPage ?? 1) - 1
  const setPage = (index: number) =>
    onFiltersChange({ ...filters, page: index > 0 ? index + 1 : undefined }, { isPush: true })
  // Deciding in bulk works on one term: the free beds belong to a term. With a
  // single term there is no choice to make, so the filter "all terms" is that term.
  const terms = occupancy.data?.terms ?? []
  const automaticTerm =
    isAutomatic && !filters.status && !filters.view
      ? terms.find((term) => term.id === filters.term)
      : undefined
  const bulkTerm = isQueue
    ? filters.term
      ? terms.find((term) => term.id === filters.term)
      : terms.length === 1
        ? terms[0]
        : undefined
    : undefined
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string>>(new Set())
  const [dialog, setDialog] = useState<{
    action: "EVALUATE" | "REJECT"
    termId: string
    applications: ListedApplication[]
  } | null>(null)
  // Filling a freed bed works on one term of the waitlist, like deciding in bulk.
  const [taken, setTaken] = useState<SubstituteTakenData | null>(null)
  const pageCount = Math.max(1, Math.ceil((query.data?.length ?? 0) / PAGE_SIZE))
  const currentPage = Math.min(page, pageCount - 1)
  // A page past the end (rows deleted, an old link) falls back to the last one that exists.
  const isPastEnd = query.data !== undefined && page > currentPage
  useEffect(() => {
    if (isPastEnd) {
      onFiltersChange(
        { ...filters, page: currentPage > 0 ? currentPage + 1 : undefined },
        { isPush: false },
      )
    }
  })
  // The general list arrives newest first, with the application number breaking ties.
  const orderedRows = automaticTerm ? query.data?.toReversed() : query.data
  const spreadsheet = useApplicationsSpreadsheetExport(
    orderedRows,
    query.isPlaceholderData || query.isError,
    hasPayments,
  )
  const visibleRows =
    orderedRows?.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE) ?? []
  // Only what the filter shows counts, so narrowing the filter never decides on a hidden row.
  const selected = bulkTerm ? (query.data ?? []).filter((row) => selectedIds.has(row.id)) : []
  const isAllSelected = (query.data?.length ?? 0) > 0 && selected.length === query.data?.length
  const selectionBar = bulkTerm && selected.length > 0 && (
    <BulkSelectionBar
      count={selected.length}
      onEvaluate={() =>
        setDialog({ action: "EVALUATE", termId: bulkTerm.id, applications: selected })
      }
      onReject={() => setDialog({ action: "REJECT", termId: bulkTerm.id, applications: selected })}
    />
  )
  const leaveBulk = (title: string, description?: string) => {
    setDialog(null)
    setSelectedIds(new Set())
    notify.success(title, description)
    void client.invalidateQueries({ queryKey: overviewKeys.all() })
    // Back to the list of all applications, where the new statuses show.
    const next = { ...filters }
    delete next.status
    onFiltersChange(next)
  }
  // Figma: Výsledek · část beze změny · desktop https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28319-22478 · mobile https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28319-22552
  const finishEvaluation = ({
    confirmed,
    waitlisted,
    rejected,
    unchanged,
  }: BulkEvaluationResult) => {
    const restCount = waitlisted.length + rejected.length
    if (confirmed.length + restCount === 0 && unchanged.length > 0) {
      leaveBulk(t("bulk.doneUnchanged", { count: unchanged.length }))
      return
    }
    const confirmedText = t("bulkEvaluation.doneConfirmed", { count: confirmed.length })
    const restText =
      rejected.length > 0
        ? t("bulkEvaluation.doneRejected", { count: rejected.length })
        : t("bulkEvaluation.doneSubstitutes", { count: waitlisted.length })
    const summary =
      restCount > 0
        ? t("bulkEvaluation.doneSplit", { confirmed: confirmedText, rest: restText })
        : confirmedText
    leaveBulk(
      t("bulkEvaluation.doneTitle", { count: confirmed.length + restCount }),
      unchanged.length > 0
        ? t("bulkEvaluation.doneSplit", {
            confirmed: summary,
            rest: t("bulkEvaluation.doneUnchanged", { count: unchanged.length }),
          })
        : summary,
    )
  }
  const hasFilters = Object.values(filters).some(Boolean)
  // Only the filter of individual accommodation is set: nobody has asked for it.
  const isOnlyIndividual =
    filters.accommodation === "INDIVIDUAL" &&
    Object.entries(filters).every(([key, value]) => !value || key === "accommodation")
  const isWaitlist = filters.status === "WAITLISTED"
  const isStatusLocked = isQueue || isWaitlist
  const hasRemovableFilters = Object.entries(filters).some(
    ([key, value]) => Boolean(value) && !(key === "status" && isStatusLocked),
  )
  const clearFilters = () => {
    if (filters.term) setSelectedIds(new Set())
    onFiltersChange(isStatusLocked ? { status: filters.status } : {})
  }
  const clearEmptySearch = () => {
    clearFilters()
    searchInput.current?.focus()
  }
  const substituteTerm = isWaitlist
    ? filters.term
      ? terms.find((term) => term.id === filters.term)
      : terms.length === 1
        ? terms[0]
        : undefined
    : undefined
  // Without a term or a room the event takes no applications yet; say what is missing instead.
  const isUnfinished =
    occupancy.data !== undefined &&
    (occupancy.data.terms.length === 0 ||
      occupancy.data.terms.every((term) => term.roomCount === 0))
  if (isUnfinished && !hasFilters && query.data?.length === 0) {
    return (
      <>
        <Seo title={t("applications.title")} />
        <PrintChecklist checklist={print.checklist} />
        <UnfinishedEvent
          eventId={eventId}
          hasTerms={occupancy.data.terms.length > 0}
          hasRooms={occupancy.data.terms.some((term) => term.roomCount > 0)}
        />
      </>
    )
  }
  // The selected tab names the section, so its `h2` is only for screen readers (DESIGN.md, event
  // header); the section's one primary action ends the segment row.
  const views = (action?: ReactNode, hasPrintAction = false) => (
    <div
      ref={actionsRef}
      className="flex flex-col gap-3 lg:flex-row lg:items-center"
    >
      <h2 className="sr-only">
        {t(
          automaticTerm
            ? "automaticCapacity.heading"
            : isWaitlist
              ? "applications.waitlistTitle"
              : "applications.title",
        )}
      </h2>
      <ApplicationViews
        eventId={eventId}
        filters={filters}
        onChange={(next) => {
          setSelectedIds(new Set())
          setTaken(null)
          onFiltersChange(next)
        }}
      />
      {action ? (
        <SectionActions
          primary={action}
          secondary={
            <>
              {spreadsheet.button}
              {hasPrintAction ? (
                <Button
                  variant="outline"
                  size="lg"
                  ref={printActionRef}
                  aria-disabled={print.isPreparing}
                  onClick={print.start}
                >
                  <Printer aria-hidden />
                  {printActionLabel}
                </Button>
              ) : null}
            </>
          }
          menu={
            <>
              {spreadsheet.menuItem}
              {hasPrintAction ? (
                <DropdownMenuItem
                  className={sectionMenuItemClassName}
                  disabled={print.isPreparing}
                  onSelect={print.start}
                >
                  {printActionLabel}
                </DropdownMenuItem>
              ) : null}
            </>
          }
        />
      ) : null}
    </div>
  )
  if (filters.view === "CHANGE_REQUESTS") {
    return (
      <div className="flex flex-col gap-6">
        <Seo title={t("applications.title")} />
        {views()}
        <PrintChecklist checklist={print.checklist} />
        <ChangeRequestsPanel eventId={eventId} />
      </div>
    )
  }
  if (taken && isWaitlist) {
    return (
      <div className="flex flex-col gap-6">
        <Seo title={t("applications.title")} />
        {views()}
        <PrintChecklist checklist={print.checklist} />
        <SubstituteTaken
          {...taken}
          onRefresh={() => {
            void occupancy.refetch()
            setTaken(null)
          }}
        />
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-6">
      <Seo title={t("applications.title")} />
      {views(
        <Button
          asChild
          size="lg"
        >
          <Link
            to={ROUTES.organizer.newApplication}
            params={{ eventId }}
          >
            <Plus className="size-4" />
            {t("manual.add")}
          </Link>
        </Button>,
        !isQueue && !isWaitlist,
      )}
      <PrintChecklist checklist={print.checklist} />
      {print.isChoosingTerm && (
        <ApplicationPrintTermDialog
          terms={print.terms}
          onClose={() => print.setIsChoosingTerm(false)}
          onSelect={print.printTerm}
          onCloseAutoFocus={(event) => {
            const desktopAction = printActionRef.current
            const action = desktopAction?.getClientRects().length
              ? desktopAction
              : actionsRef.current?.querySelector<HTMLButtonElement>(
                  '[data-slot="dropdown-menu-trigger"]',
                )
            if (action) {
              event.preventDefault()
              action.focus()
            }
          }}
        />
      )}
      {automaticTerm ? <AutomaticCapacity term={automaticTerm} /> : null}
      {substituteTerm && (
        <SubstitutesPanel
          hasWaitlistedParticipants={(query.data?.length ?? 0) > 0}
          eventId={eventId}
          term={substituteTerm}
          onTaken={setTaken}
          onConfirmed={(applicationId) => {
            void client.invalidateQueries({ queryKey: occupancyQueryOptions(eventId).queryKey })
            notify.success(t("substitutes.confirmed"))
            // The application of the confirmed participant, where the payment details are.
            void navigate({ to: ROUTES.organizer.application, params: { eventId, applicationId } })
          }}
        />
      )}
      {substituteTerm && (
        <SubstituteHistory
          eventId={eventId}
          term={substituteTerm}
        />
      )}
      <>
        <div className="flex flex-wrap items-center gap-2">
          <form
            id="term-waitlist"
            role="search"
            aria-label={t("applications.search")}
            className="relative min-w-0 flex-1 lg:flex-none"
            onSubmit={(event) => event.preventDefault()}
          >
            <Label
              className="sr-only"
              htmlFor="applications-search"
            >
              {t("applications.search")}
            </Label>
            <Search
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              ref={searchInput}
              id="applications-search"
              name="q"
              type="search"
              maxLength={100}
              defaultValue={filters.q ?? ""}
              placeholder={t("applications.searchPlaceholder")}
              className="h-control w-full py-0 pl-control lg:w-56"
              onChange={(event) => {
                const q = event.target.value.trim()
                onFiltersChange({ ...filters, q: q === "" ? undefined : q })
              }}
            />
          </form>
          <ApplicationFilters
            hasPayments={hasPayments}
            onClear={clearFilters}
            filters={filters}
            terms={(occupancy.data?.terms ?? []).map((term) => ({
              id: term.id,
              name: formatDateRange(term.startsOn, term.endsOn, { shouldShowYear: true }),
            }))}
            onChange={(next) => {
              if (next.term !== filters.term) setSelectedIds(new Set())
              onFiltersChange(next)
            }}
          />
        </div>
        {query.isPending ? (
          <ListSkeleton />
        ) : query.isError ? (
          <ErrorState
            title={t("applications.error")}
            error={query.error}
            onRetry={() => void query.refetch()}
          />
        ) : (
          <section
            aria-busy={query.isFetching}
            className="flex flex-col gap-4 md:rounded-lg md:border md:border-border-strong md:bg-card md:p-6"
          >
            <div className="flex flex-wrap justify-between gap-2">
              <h2 className="text-lg font-semibold">
                {t("applications.count", { count: query.data.length })}
              </h2>
              <p className="text-sm text-muted-foreground">
                {t(
                  isQueue || automaticTerm
                    ? "applications.sortQueue"
                    : isWaitlist && filters.term
                      ? "applications.sortWaitlist"
                      : "applications.sort",
                )}
              </p>
            </div>
            {isQueue && !bulkTerm && terms.length > 1 && query.data.length > 0 && (
              <p className="text-sm text-muted-foreground">{t("bulk.chooseTerm")}</p>
            )}
            {bulkTerm && query.data.length > 0 && (
              <div className="flex items-center gap-3">
                <Checkbox
                  id="applications-select-all"
                  className="size-6"
                  checked={isAllSelected || (selected.length > 0 && "indeterminate")}
                  onCheckedChange={(checked) =>
                    setSelectedIds(
                      checked === true
                        ? new Set((query.data ?? []).map((row) => row.id))
                        : new Set(),
                    )
                  }
                />
                <Label
                  htmlFor="applications-select-all"
                  className="text-base font-normal"
                >
                  {t("bulk.selectAll", { count: query.data.length })}
                </Label>
              </div>
            )}
            {!isMobile && selectionBar}
            {query.data.length === 0 && isOnlyIndividual && !isQueue ? (
              // Nobody asked for individual accommodation yet.
              <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border px-6 py-10 text-center">
                <span className="flex size-12 items-center justify-center rounded-full bg-accent text-accent-foreground">
                  <BedDouble
                    className="size-6"
                    aria-hidden="true"
                  />
                </span>
                <h2 className="text-lg font-semibold">{t("applications.emptyIndividualTitle")}</h2>
                <p className="max-w-prose text-sm text-muted-foreground">
                  {t("applications.emptyIndividualHint")}
                </p>
                <Button
                  variant="secondary"
                  size="lg"
                  className="mt-2 border border-border"
                  onClick={clearEmptySearch}
                >
                  <FilterX
                    className="size-4 shrink-0"
                    aria-hidden="true"
                  />
                  {t("applications.clearSearchAndFilters")}
                </Button>
              </div>
            ) : query.data.length === 0 ? (
              <div className="flex flex-col items-start gap-4 py-6">
                <p className="text-sm text-muted-foreground">
                  {isQueue && !hasRemovableFilters
                    ? t("queue.empty")
                    : t(hasFilters ? "applications.empty" : "applications.noApplications")}
                </p>
                {isQueue && !hasRemovableFilters && (
                  <p className="text-sm text-muted-foreground">{t("queue.emptyHint")}</p>
                )}
                {hasRemovableFilters && (
                  <Button
                    variant="secondary"
                    size="lg"
                    className="h-auto min-h-control cursor-pointer border border-border whitespace-normal transition-colors hover:border-input hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent active:border-primary active:bg-accent/80"
                    onClick={clearEmptySearch}
                  >
                    <FilterX
                      className="size-4 shrink-0"
                      aria-hidden="true"
                    />
                    {t("applications.clearSearchAndFilters")}
                  </Button>
                )}
              </div>
            ) : (
              <>
                {isWaitlist ? (
                  <>
                    <div className="hidden md:-mx-6 md:block">
                      <Table>
                        <TableHeader className="[&_th]:h-10 [&_th]:px-4">
                          <TableRow>
                            {bulkTerm && (
                              <TableHead className="w-10">
                                <span className="sr-only">{t("bulk.selected")}</span>
                              </TableHead>
                            )}
                            {(["participant", "terms", "payment", "dueAndOwed", "detail"] as const)
                              .filter((key) => hasPayments || key !== "payment")
                              .map((key) => (
                                <TableHead key={key}>{t(`applications.${key}`)}</TableHead>
                              ))}
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {visibleRows.map((row) => (
                            <TableRow
                              key={row.id}
                              data-state={selectedIds.has(row.id) ? "selected" : undefined}
                              className="cursor-pointer data-[state=selected]:bg-accent [&>td]:px-4 [&>td]:py-2"
                              onClick={(event) => {
                                if (!opensDetail(event)) return
                                void navigate({
                                  to: ROUTES.organizer.application,
                                  params: { eventId, applicationId: row.id },
                                })
                              }}
                            >
                              {bulkTerm && (
                                <TableCell onClick={(event) => event.stopPropagation()}>
                                  <ApplicationSelectRow
                                    row={row}
                                    selectedIds={selectedIds}
                                    onChange={setSelectedIds}
                                  />
                                </TableCell>
                              )}
                              <TableCell className="max-w-72 min-w-0 whitespace-normal">
                                <ApplicationIdentity application={row} />
                              </TableCell>
                              <TableCell className="whitespace-normal">
                                <ApplicationTerms
                                  application={row}
                                  filters={filters}
                                />
                              </TableCell>
                              {hasPayments && (
                                <TableCell>
                                  <ApplicationPaymentStatus application={row} />
                                </TableCell>
                              )}
                              <TableCell>
                                <p className="tabular-nums">
                                  <MoneyAmount amountCzk={row.amountDueCzk} />
                                </p>
                                {hasPayments && (
                                  <p className="text-sm text-muted-foreground tabular-nums">
                                    {t("applications.owed")}{" "}
                                    <MoneyAmount amountCzk={row.amountOwedCzk} />
                                  </p>
                                )}
                              </TableCell>
                              <TableCell>
                                <Button
                                  asChild
                                  variant="outline"
                                  size="sm"
                                >
                                  <Link
                                    to={ROUTES.organizer.application}
                                    params={{ eventId, applicationId: row.id }}
                                  >
                                    {t("applications.applicationDetail")}
                                  </Link>
                                </Button>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                    <ApplicationCards
                      rows={visibleRows}
                      eventId={eventId}
                      filters={filters}
                      hasPayments={hasPayments}
                      isSelectable={Boolean(bulkTerm)}
                      selectedIds={selectedIds}
                      onSelectedChange={setSelectedIds}
                    />
                  </>
                ) : (
                  <ul
                    aria-label={t("applications.title")}
                    className="list-none divide-y rounded-xl border border-border-strong bg-card"
                  >
                    {visibleRows.map((application) => (
                      <ApplicationListRow
                        key={application.id}
                        application={application}
                        eventId={eventId}
                        filters={filters}
                        occupancy={terms}
                        isAutomatic={isAutomatic}
                        hasPayments={hasPayments}
                        selection={
                          bulkTerm && (
                            <ApplicationSelectRow
                              row={application}
                              selectedIds={selectedIds}
                              onChange={setSelectedIds}
                            />
                          )
                        }
                        isSelected={selectedIds.has(application.id)}
                        hasCurrentApplications={!query.isPlaceholderData}
                      />
                    ))}
                  </ul>
                )}
                <Pagination
                  page={currentPage}
                  pageCount={pageCount}
                  pageSize={PAGE_SIZE}
                  total={query.data.length}
                  onPageChange={setPage}
                />
                {isMobile && selectionBar}
              </>
            )}
          </section>
        )}
        {isWaitlist && (
          <Alert role="status">
            <AlertTitle className="line-clamp-none">
              {t("applications.waitlistNoteTitle")}
            </AlertTitle>
            <AlertDescription>{t("applications.waitlistNote")}</AlertDescription>
          </Alert>
        )}
      </>
      {dialog?.termId === bulkTerm?.id && dialog?.action === "EVALUATE" && (
        <BulkEvaluateDialog
          eventId={eventId}
          termId={dialog.termId}
          applications={dialog.applications}
          onClose={() => setDialog(null)}
          onDone={finishEvaluation}
        />
      )}
      {dialog?.termId === bulkTerm?.id && dialog?.action === "REJECT" && (
        <BulkDecisionDialog
          eventId={eventId}
          termId={dialog.termId}
          applications={dialog.applications}
          onClose={() => setDialog(null)}
          onDone={({ changed, unchanged }) =>
            leaveBulk(
              t("bulk.doneRejected", { count: changed }),
              unchanged > 0 ? t("bulk.doneUnchanged", { count: unchanged }) : undefined,
            )
          }
        />
      )}
    </div>
  )
}

// Figma: Automatické vyhodnocení · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK?node-id=19088-23988 (shared capacity 19088-24704)
function AutomaticCapacity({ term }: { term: TermOccupancy }) {
  const { t } = useTranslation("eventOverview")
  const groups = term.byGender
  const description = groups
    ? groups.FEMALE.free <= 0 && groups.MALE.free > 0
      ? "womenFull"
      : groups.MALE.free <= 0 && groups.FEMALE.free > 0
        ? "menFull"
        : "genderRule"
    : term.free <= 0
      ? "sharedFull"
      : "sharedRule"
  return (
    <div className="flex flex-col gap-3">
      <Alert>
        <AlertTitle>
          {groups
            ? t("automaticCapacity.genderTitle", {
                women: groups.FEMALE.confirmed,
                womenBeds: groups.FEMALE.capacity,
                men: groups.MALE.confirmed,
                menBeds: groups.MALE.capacity,
              })
            : t("automaticCapacity.sharedTitle", {
                confirmed: term.confirmed,
                beds: term.capacity,
                count: term.capacity,
              })}
        </AlertTitle>
        <AlertDescription>{t(`automaticCapacity.${description}`)}</AlertDescription>
      </Alert>
      <p className="text-sm text-muted-foreground">{t("automaticCapacity.receipt")}</p>
    </div>
  )
}
