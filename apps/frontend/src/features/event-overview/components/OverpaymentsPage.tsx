import { useEffect, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { BackLink } from "@/components/atoms/BackLink"
import { MoneyAmount } from "@/components/atoms/MoneyAmount"
import { Seo } from "@/components/atoms/Seo"
import { EmptyState } from "@/components/molecules/EmptyState"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog"
import { Table, TableBody, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { usePagination } from "@/hooks/usePagination"
import { notify } from "@/lib/notify"

import {
  overpaymentsQueryOptions,
  type Overpayment,
} from "@/features/event-overview/api/overpayments"
import {
  paymentQueryOptions,
  type PaymentApplication,
} from "@/features/event-overview/api/payments"
import { OverpaymentRow } from "@/features/event-overview/components/OverpaymentRow"
import {
  ALL_TERMS,
  OverpaymentsFilters,
  type TermOption,
} from "@/features/event-overview/components/OverpaymentsFilters"
import { PaymentEditor, type RecordType } from "@/features/event-overview/components/PaymentEditor"
import { PaymentListPagination } from "@/features/event-overview/components/PaymentListPagination"
import { paymentSearch } from "@/features/event-overview/lib/payment-search"

const rowKey = (entry: Pick<Overpayment, "applicationId" | "termId">) =>
  `${entry.applicationId}:${entry.termId}`

// Figma (Design system v2): #371 Přehled nevrácených přeplatků · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=23402-93403 (360 px: 23402-93706)
// Figma (Design system v2): #371 Po částečné vratce 23402-93907 (360 px: 23402-94218), po úplné 23402-94427 (360 px: 23402-94721), prázdný stav 23402-94910 (360 px: 23402-95075)
export function OverpaymentsPage({ eventId, terms }: { eventId: string; terms: TermOption[] }) {
  const { t } = useTranslation("eventOverview")
  const query = useQuery(overpaymentsQueryOptions(eventId))
  const [search, setSearch] = useState("")
  const [termId, setTermId] = useState(ALL_TERMS)
  const [editor, setEditor] = useState<Overpayment | null>(null)
  const [refundedKey, setRefundedKey] = useState<string | null>(null)
  const entries = query.data ?? []
  const options = new Map(terms.map((term) => [term.id, term]))
  for (const entry of entries) {
    if (!options.has(entry.termId)) {
      options.set(entry.termId, {
        id: entry.termId,
        name: entry.termName,
        startsOn: entry.startsOn,
        endsOn: entry.endsOn,
      })
    }
  }
  const searchFilter = paymentSearch(search, entries)
  const matches = entries.filter(
    (entry) => (termId === ALL_TERMS || entry.termId === termId) && searchFilter.matches(entry),
  )
  const total = entries.reduce((sum, entry) => sum + entry.amountCzk, 0)
  const isFiltered = searchFilter.hasSearch || termId !== ALL_TERMS
  const { pageItems, ...pagination } = usePagination(matches, JSON.stringify([search, termId]))
  const openRefund = (entry: Overpayment) => {
    setRefundedKey(null)
    setEditor(entry)
  }
  return (
    <section className="flex min-w-0 flex-col gap-6">
      <Seo title={t("overpayments.title")} />
      <div className="flex flex-col gap-3">
        <BackLink
          to={ROUTES.organizer.eventPayments}
          params={{ eventId }}
        >
          {t("overpayments.back")}
        </BackLink>
        <div className="flex min-w-0 flex-col gap-2 wrap-anywhere">
          <h2 className="text-2xl font-bold tracking-tight">{t("overpayments.title")}</h2>
        </div>
      </div>

      {query.isPending ? (
        <LoadingState />
      ) : query.isError ? (
        <ErrorState
          title={t("overpayments.error")}
          error={query.error}
          onRetry={() => void query.refetch()}
        />
      ) : (
        <>
          <div className="flex flex-col items-start gap-1 rounded-lg border border-border-strong bg-card p-5 nested:border-border">
            <span className="text-sm text-muted-foreground">{t("overpayments.total")}</span>
            <MoneyAmount
              amountCzk={total}
              className="text-2xl font-bold"
            />
            <p className="text-sm text-muted-foreground">
              {t("overpayments.totalScope", {
                count: new Set(entries.map((entry) => entry.applicationId)).size,
              })}
            </p>
          </div>
          <OverpaymentsFilters
            search={search}
            isFiltered={isFiltered}
            termId={termId}
            terms={[...options.values()]}
            onSearchChange={(value) => {
              setRefundedKey(null)
              setSearch(value)
            }}
            onTermChange={(value) => {
              setRefundedKey(null)
              setTermId(value)
            }}
            onClear={() => {
              setRefundedKey(null)
              setSearch("")
              setTermId(ALL_TERMS)
            }}
          />
          {matches.length > 0 ? (
            <div className="flex flex-col gap-4 md:gap-0 md:overflow-hidden md:rounded-lg md:border md:border-border-strong md:bg-card">
              <Table className="block w-full md:table">
                <caption className="sr-only">{t("overpayments.title")}</caption>
                <TableHeader className="sr-only md:not-sr-only md:table-header-group">
                  <TableRow>
                    <TableHead className="h-12 px-4 md:pl-6">
                      {t("overpayments.participant")}
                    </TableHead>
                    <TableHead className="px-3 xl:px-4">{t("overpayments.term")}</TableHead>
                    <TableHead className="px-3 xl:px-4">{t("overpayments.status")}</TableHead>
                    <TableHead className="px-3 text-right xl:px-4">
                      {t("overpayments.amount")}
                    </TableHead>
                    <TableHead className="px-3 xl:px-4">
                      {t("overpayments.variableSymbol")}
                    </TableHead>
                    <TableHead className="px-3 xl:px-4">
                      <span className="sr-only">{t("overpayments.refund")}</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="grid gap-4 md:table-row-group">
                  {pageItems.map((entry) => (
                    <OverpaymentRow
                      key={rowKey(entry)}
                      eventId={eventId}
                      entry={entry}
                      isRefunded={refundedKey === rowKey(entry)}
                      onRefund={() => openRefund(entry)}
                    />
                  ))}
                </TableBody>
              </Table>
              <PaymentListPagination
                {...pagination}
                onPageChange={pagination.setPage}
              />
            </div>
          ) : (
            <EmptyState
              title={t(isFiltered ? "overpayments.noMatches" : "overpayments.emptyTitle")}
              message={isFiltered ? undefined : t("overpayments.emptyDescription")}
            />
          )}
        </>
      )}
      {editor ? (
        <RefundEditor
          entry={editor}
          onClose={() => setEditor(null)}
          onStale={query.refetch}
          onRecorded={(type, termId) => {
            if (type === "refund" && termId) {
              notify.success(t("overpayments.refundRecorded"))
              setRefundedKey(rowKey({ applicationId: editor.applicationId, termId }))
            }
          }}
        />
      ) : null}
    </section>
  )
}

function RefundEditor({
  entry,
  onClose,
  onStale,
  onRecorded,
}: {
  entry: Overpayment
  onClose: () => void
  onStale: () => void
  onRecorded: (type: RecordType, termId?: string) => void
}) {
  const { t } = useTranslation("eventOverview")
  const query = useQuery({ ...paymentQueryOptions(entry.applicationId), refetchOnMount: "always" })
  // Seed the form only from a fresh response. Keep its mutation state mounted while
  // later refetches update the limit, including when the refund removes the overpayment.
  const [initialData, setInitialData] = useState<PaymentApplication | null>(null)
  const term = query.data?.terms.find((item) => item.termId === entry.termId)
  const hasRefundableAmount = (term?.refundableCzk ?? 0) > 0
  const isFresh = query.isFetchedAfterMount && !query.isFetching && query.isSuccess
  const isStale = !initialData && isFresh && !hasRefundableAmount
  useEffect(() => {
    if (isStale) onStale()
  }, [isStale, onStale])
  if (!initialData && isFresh && hasRefundableAmount) {
    setInitialData(query.data)
  }
  if (initialData) {
    return (
      <PaymentEditor
        application={query.data ?? initialData}
        term={initialData.terms.find((item) => item.termId === entry.termId)}
        initialType="refund"
        onClose={onClose}
        onRecorded={onRecorded}
      />
    )
  }
  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose()
      }}
    >
      <DialogContent aria-describedby={undefined}>
        <DialogTitle>{t("payment.refundTitle")}</DialogTitle>
        {!query.isFetchedAfterMount || query.isFetching ? (
          <LoadingState />
        ) : query.isError ? (
          <ErrorState
            title={t("overpayments.error")}
            error={query.error}
            onRetry={() => void query.refetch()}
          />
        ) : (
          <p>{t("overpayments.refundNoLongerAvailable")}</p>
        )}
      </DialogContent>
    </Dialog>
  )
}
