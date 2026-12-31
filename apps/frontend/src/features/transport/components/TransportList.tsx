import { useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Plus } from "lucide-react"
import { useTranslation } from "react-i18next"

import { SelectedLabel } from "@/components/atoms/SelectedLabel"
import { Seo } from "@/components/atoms/Seo"
import { EmptyState } from "@/components/molecules/EmptyState"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { PrintChecklist } from "@/components/molecules/PrintChecklist"
import { SectionActions } from "@/components/molecules/SectionActions"
import { SectionHeader } from "@/components/molecules/SectionHeader"
import { ViewToggleGroup, ViewToggleGroupItem } from "@/components/molecules/ViewToggleGroup"
import { Button } from "@/components/ui/button"
import { useOnPragueDayChange } from "@/hooks/useOnPragueDayChange"
import { usePrintChecklist } from "@/hooks/usePrintChecklist"
import { todayIsoInAppZone } from "@/lib/date-input"

import {
  eventTransportQueryOptions,
  termTransportParticipantsQueryOptions,
  transportKeys,
  transportParticipantsQueryOptions,
  type TransportKind,
  type TransportSummary,
} from "@/features/transport/api/transport"
import { DeleteTransportDialog } from "@/features/transport/components/DeleteTransportDialog"
import { StayChanges } from "@/features/transport/components/StayChanges/StayChanges"
import { TermTransportRoster } from "@/features/transport/components/TermTransportRoster/TermTransportRoster"
import { TransportCard } from "@/features/transport/components/TransportCard/TransportCard"
import { TransportDialog } from "@/features/transport/components/TransportDialog"
import { TransportTermSelect } from "@/features/transport/components/TransportList/TransportTermSelect"
import { useTransportSpreadsheetExport } from "@/features/transport/hooks/useTransportSpreadsheetExport"
import { transportChecklist } from "@/features/transport/lib/transportChecklist"
import { withoutEndedExcess } from "@/features/transport/lib/withoutEndedExcess"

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
  // `exceededBy` stops counting after the last day of the term, the server decides by the day.
  useOnPragueDayChange(async () => {
    const filters = { queryKey: transportKeys.event(eventId) }
    // Invalidating joins a first load already on its way, which may carry yesterday's answer.
    await client.cancelQueries(filters)
    // Yesterday's warnings and editors go at once: they would stay for good if the refresh failed.
    const today = todayIsoInAppZone()
    const data = client.setQueryData(
      eventTransportQueryOptions(eventId).queryKey,
      (data) => data && withoutEndedExcess(data, today),
    )
    // Closes an open bulk assignment too, its preview may still warn about the ended term.
    for (const { termId } of data?.terms.filter(({ endsOn }) => endsOn < today) ?? []) {
      client.setQueryData(
        termTransportParticipantsQueryOptions(eventId, termId).queryKey,
        (roster) => roster && { ...roster, isEditable: false },
      )
    }
    await client.invalidateQueries(filters)
  })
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
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <ViewToggleGroup
            isGrid
            aria-label={t("views.label")}
            value={view}
            onValueChange={(value) => {
              if (value) setView(value)
            }}
          >
            <ViewToggleGroupItem value="connections">{t("views.connections")}</ViewToggleGroupItem>
            <ViewToggleGroupItem value="participants">
              {t("views.participants")}
            </ViewToggleGroupItem>
            <ViewToggleGroupItem value="stay">
              <span className="text-center whitespace-normal">
                <SelectedLabel>{t("views.stay")}</SelectedLabel>
              </span>
            </ViewToggleGroupItem>
          </ViewToggleGroup>
          {view === "connections" ? (
            <SectionActions
              secondary={spreadsheet.button}
              menu={spreadsheet.menuItem}
              primary={
                hasTransports ? (
                  <Button
                    size="lg"
                    onClick={addTransport}
                  >
                    <Plus aria-hidden />
                    {t("add")}
                  </Button>
                ) : null
              }
            />
          ) : null}
        </div>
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
        <section aria-label={t("listTitle")}>
          {hasTransports ? (
            <ul className="flex flex-col gap-4">
              {term.transports.map((item) => (
                <li key={item.id}>
                  <TransportCard
                    eventId={eventId}
                    transport={item}
                    isPrintPreparing={isPreparing}
                    onPrint={() => printTransport(item)}
                    onEdit={() => {
                      setEditor({ kind: item.kind, transport: item })
                    }}
                    onDelete={() => {
                      setDeleting(item)
                    }}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              className="mx-auto max-w-90 px-4 py-16"
              title={t("empty")}
              message={t("add")}
              action={
                <Button
                  size="lg"
                  className="w-full max-w-58 sm:max-w-none"
                  onClick={addTransport}
                >
                  <Plus aria-hidden />
                  {t("add")}
                </Button>
              }
            />
          )}
        </section>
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
