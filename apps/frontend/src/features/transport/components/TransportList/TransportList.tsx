import { useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { Seo } from "@/components/atoms/Seo"
import { EmptyState } from "@/components/molecules/EmptyState"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { PrintChecklist } from "@/components/molecules/PrintChecklist"
import { SectionHeader } from "@/components/molecules/SectionHeader"
import { usePrintChecklist } from "@/hooks/usePrintChecklist"

import {
  eventTransportQueryOptions,
  transportParticipantsQueryOptions,
  type TransportKind,
  type TransportSummary,
} from "@/features/transport/api/transport"
import { DeleteTransportDialog } from "@/features/transport/components/DeleteTransportDialog"
import { StayChanges } from "@/features/transport/components/StayChanges/StayChanges"
import { TermTransportRoster } from "@/features/transport/components/TermTransportRoster/TermTransportRoster"
import { TransportDialog } from "@/features/transport/components/TransportDialog"
import { useForgetEndedExcess } from "@/features/transport/components/TransportList/hooks/useForgetEndedExcess"
import { useTransportSpreadsheetExport } from "@/features/transport/components/TransportList/hooks/useTransportSpreadsheetExport"
import { transportChecklist } from "@/features/transport/components/TransportList/lib/transportChecklist"
import { TransportConnections } from "@/features/transport/components/TransportList/TransportConnections"
import { TransportTermSelect } from "@/features/transport/components/TransportList/TransportTermSelect"
import { TransportToolbar } from "@/features/transport/components/TransportList/TransportToolbar"

type Editor = { kind: TransportKind; transport?: TransportSummary }

// Figma (Design system v2): Transport export · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27793-125210 (360 px: 28024-24145)
// Figma: #760 Doprava · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27789-253676 (360 px: 27789-254223)
// Figma: #661 Přepínač pohledů · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27803-7299
export function TransportList({
  eventId,
  termId,
  onTermChange,
}: {
  eventId: string
  /** From the address, so a reload or a copied link shows the same term. */
  termId?: string
  onTermChange: (termId: string) => void
}) {
  const { t } = useTranslation("transport")
  const client = useQueryClient()
  const { checklist, isPreparing, print } = usePrintChecklist()
  const query = useQuery(eventTransportQueryOptions(eventId))
  useForgetEndedExcess(eventId)
  const [view, setView] = useState("connections")
  const [editor, setEditor] = useState<Editor | null>(null)
  const [deleting, setDeleting] = useState<TransportSummary | null>(null)

  const term = query.data?.terms.find((item) => item.termId === termId) ?? query.data?.terms[0]
  const spreadsheet = useTransportSpreadsheetExport(eventId, term)

  if (!query.data) {
    return query.isError ? (
      <ErrorState
        title={t("loadFailed")}
        error={query.error}
        onRetry={() => {
          void query.refetch()
        }}
      />
    ) : (
      <LoadingState />
    )
  }
  const { eventName, terms } = query.data
  if (!term) {
    return (
      <div className="flex flex-col gap-6">
        <Seo title={t("title")} />
        <SectionHeader
          isTitleHidden
          title={t("title")}
        />
        <EmptyState message={t("noTerms")} />
      </div>
    )
  }
  const hasOwn = term.transports.some((item) => item.kind === "OWN")
  const copyable = terms
    .filter((item) => item.termId !== term.termId)
    .flatMap((item) => item.transports.filter((transport) => transport.kind === "SCHEDULED"))

  const hasTransports = term.transports.length > 0
  const addTransport = () => {
    setEditor({ kind: "SCHEDULED" })
  }

  const printTransport = (item: TransportSummary) => {
    void print(async () => {
      const data = await client.fetchQuery({
        ...transportParticipantsQueryOptions(eventId, item.id, true),
        staleTime: 0,
      })
      return transportChecklist(t, eventName, item, data)
    })
  }

  const termSelect = (
    <TransportTermSelect
      terms={terms}
      value={term.termId}
      onChange={onTermChange}
    />
  )

  return (
    <div className={view === "participants" ? "flex flex-col gap-4" : "flex flex-col gap-6"}>
      <Seo title={t("title")} />
      <PrintChecklist checklist={checklist} />
      <SectionHeader
        isTitleHidden
        title={t("title")}
      />
      <div className="flex flex-col gap-3">
        <TransportToolbar
          view={view}
          onViewChange={setView}
          spreadsheet={spreadsheet}
          onAdd={hasTransports ? addTransport : undefined}
        />
        {view === "participants" ? null : <div className="flex">{termSelect}</div>}
      </div>
      {view === "participants" ? (
        <TermTransportRoster
          eventId={eventId}
          term={term}
          termSelect={termSelect}
        />
      ) : view === "stay" ? (
        <StayChanges
          eventId={eventId}
          termId={term.termId}
        />
      ) : (
        <TransportConnections
          eventId={eventId}
          transports={term.transports}
          isPrintPreparing={isPreparing}
          onAdd={addTransport}
          onPrint={printTransport}
          onEdit={(item) => {
            setEditor({ kind: item.kind, transport: item })
          }}
          onDelete={setDeleting}
        />
      )}
      {editor ? (
        <TransportDialog
          key={editor.transport?.id ?? `new-${editor.kind}`}
          eventId={eventId}
          term={term}
          kind={editor.kind}
          transport={editor.transport}
          canAddOwn={!hasOwn}
          copyable={copyable}
          onClose={() => {
            setEditor(null)
          }}
        />
      ) : null}
      {deleting ? (
        <DeleteTransportDialog
          eventId={eventId}
          transport={deleting}
          onClose={() => {
            setDeleting(null)
          }}
        />
      ) : null}
    </div>
  )
}
