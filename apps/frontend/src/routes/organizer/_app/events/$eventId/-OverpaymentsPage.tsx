import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { MoneyAmount } from "@/components/atoms/MoneyAmount"
import { Seo } from "@/components/atoms/Seo"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { SectionHeader } from "@/components/molecules/SectionHeader"
import { useRememberedView } from "@/hooks/useRememberedView"

import {
  overpaymentsQueryOptions,
  type Overpayment,
} from "@/features/event-overview/api/overpayments"
import { OverpaymentsFilters } from "@/features/event-overview/components/OverpaymentsFilters"
import { OverpaymentsTable } from "@/features/event-overview/components/OverpaymentsTable/OverpaymentsTable"
import { PaymentsViewNavigation } from "@/features/event-overview/components/PaymentsViewNavigation"
import { RowPaymentEditor } from "@/features/event-overview/components/RowPaymentEditor"
import {
  ALL_OVERPAYMENT_TERMS,
  overpaymentRowKey,
  selectOverpayments,
  type TermOption,
} from "@/features/event-overview/lib/overpayment-selection"

// Figma (Design system v2): #371 Přehled nevrácených přeplatků · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=23402-93403 (360 px: 23402-93706)
// Figma (Design system v2): #371 Po částečné vratce 23402-93907 (360 px: 23402-94218), po úplné 23402-94427 (360 px: 23402-94721), prázdný stav 23402-94910 (360 px: 23402-95075)
export function OverpaymentsPage({
  eventId,
  terms,
}: {
  eventId: string
  /** `undefined` until the event is loaded. */
  terms: TermOption[] | undefined
}) {
  const { t } = useTranslation("eventOverview")
  const query = useQuery(overpaymentsQueryOptions(eventId))
  const [{ search, termId, page }, setView] = useRememberedView(`${eventId}:overpayments`, {
    search: "",
    termId: ALL_OVERPAYMENT_TERMS,
    page: 0,
  })
  const [editor, setEditor] = useState<Overpayment | null>(null)
  const [refundedKey, setRefundedKey] = useState<string | null>(null)
  const { options, matches, total, applicationCount, isFiltered } = selectOverpayments(
    query.data ?? [],
    terms ?? [],
    search,
    termId,
  )
  // A remembered term can be deleted meanwhile: it would hide every row.
  const isTermGone =
    terms !== undefined &&
    query.data !== undefined &&
    termId !== ALL_OVERPAYMENT_TERMS &&
    !options.some((term) => term.id === termId)
  if (isTermGone) setView({ termId: ALL_OVERPAYMENT_TERMS, page: 0 })
  const openRefund = (entry: Overpayment) => {
    setRefundedKey(null)
    setEditor(entry)
  }
  return (
    <section className="flex min-w-0 flex-col gap-6">
      <Seo title={t("overpayments.title")} />
      <SectionHeader
        isTitleHidden
        title={t("overpayments.title")}
      />
      <PaymentsViewNavigation
        eventId={eventId}
        view="overpayments"
      />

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
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 rounded-lg border border-border-strong bg-card p-4 nested:border-border">
            <span className="text-sm font-medium">{t("overpayments.total")}</span>
            <MoneyAmount
              amountCzk={total}
              className="text-2xl font-medium"
            />
            <p className="col-span-2 text-sm">
              {t("overpayments.totalScope", {
                count: applicationCount,
              })}
            </p>
          </div>
          <OverpaymentsFilters
            search={search}
            isFiltered={isFiltered}
            termId={termId}
            terms={options}
            onSearchChange={(value) => {
              setRefundedKey(null)
              setView({ search: value, page: 0 })
            }}
            onTermChange={(value) => {
              setRefundedKey(null)
              setView({ termId: value, page: 0 })
            }}
            onClear={() => {
              setRefundedKey(null)
              setView({ search: "", termId: ALL_OVERPAYMENT_TERMS, page: 0 })
            }}
          />
          <OverpaymentsTable
            eventId={eventId}
            entries={matches}
            isFiltered={isFiltered}
            page={page}
            onPageChange={(next) => setView({ page: next })}
            refundedKey={refundedKey}
            onRefund={openRefund}
          />
        </>
      )}
      {editor ? (
        <RowPaymentEditor
          applicationId={editor.applicationId}
          termId={editor.termId}
          type="refund"
          onClose={() => setEditor(null)}
          onStale={query.refetch}
          onRecorded={(type, termId) => {
            if (type === "refund" && termId) {
              setRefundedKey(overpaymentRowKey({ applicationId: editor.applicationId, termId }))
            }
          }}
        />
      ) : null}
    </section>
  )
}
