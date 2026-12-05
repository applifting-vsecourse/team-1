import { useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { Seo } from "@/components/atoms/Seo"
import { EmptyState } from "@/components/molecules/EmptyState"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { PrintChecklist } from "@/components/molecules/PrintChecklist"
import { SectionActions } from "@/components/molecules/SectionActions"
import { SectionHeader } from "@/components/molecules/SectionHeader"
import { useSpreadsheetExport } from "@/components/molecules/SpreadsheetExportAction"
import { ToolbarSelectTrigger } from "@/components/molecules/ToolbarSelectTrigger"
import { ViewToggleGroup, ViewToggleGroupItem } from "@/components/molecules/ViewToggleGroup"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem } from "@/components/ui/select"
import { usePrintChecklist } from "@/hooks/usePrintChecklist"
import { formatDate, formatTime } from "@/lib/date"
import { termDatesLine, termLine } from "@/lib/term-label"

import {
  eventTransportQueryOptions,
  transportParticipantsQueryOptions,
  type TransportKind,
  type TransportSummary,
} from "@/features/transport/api/transport"
import { DeleteTransportDialog } from "@/features/transport/components/DeleteTransportDialog"
import { StayChanges } from "@/features/transport/components/StayChanges"
import { TransportCard } from "@/features/transport/components/TransportCard"
import { TransportDialog } from "@/features/transport/components/TransportDialog"
import { departureText } from "@/features/transport/lib/departure"

type Editor = { kind: TransportKind; transport?: TransportSummary }

// Figma (Design system v2): Transport export · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27793-125210 (360 px: 28024-24145)
// Figma: #760 Doprava · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27789-253676 (360 px: 27789-254223)
// Figma: #661 Přepínač pohledů · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27803-7299
export function TransportList({ eventId }: { eventId: string }) {
  const { t } = useTranslation(["transport", "common"])
  const client = useQueryClient()
  const { checklist, isPreparing, print } = usePrintChecklist()
  const query = useQuery(eventTransportQueryOptions(eventId))
  const [view, setView] = useState("connections")
  const [termId, setTermId] = useState<string | null>(null)
  const [editor, setEditor] = useState<Editor | null>(null)
  const [deleting, setDeleting] = useState<TransportSummary | null>(null)

  const term = query.data?.terms.find((item) => item.termId === termId) ?? query.data?.terms[0]
  const nameOf = (item: TransportSummary) => (item.kind === "OWN" ? t("own") : item.name)
  const whenOf = (item: TransportSummary) =>
    item.departureAt ? departureText(item.departureAt, t("at")) : null
  const spreadsheet = useSpreadsheetExport(
    t("title"),
    async () => {
      if (!term) return []
      const termLabel = termDatesLine({ ...term, name: term.termName })
      const rides = await Promise.all(
        term.transports.map(async (ride) => ({
          ride,
          participants: (
            await client.fetchQuery(transportParticipantsQueryOptions(eventId, ride.id))
          ).participants,
        })),
      )
      return [
        {
          sheet: t("title"),
          headers: [
            t("termLabel"),
            t("nameColumn"),
            t("departureColumn"),
            t("placeColumn"),
            t("spreadsheetExport.participants", { ns: "common" }),
          ],
          rows: rides.map(({ ride, participants }) => [
            termLabel,
            nameOf(ride),
            whenOf(ride),
            ride.departurePlace,
            participants.length,
          ]),
        },
        {
          sheet: t("spreadsheetExport.participants", { ns: "common" }),
          headers: [
            t("termLabel"),
            t("choiceLabel"),
            t("nameColumn"),
            t("spreadsheetExport.email", { ns: "common" }),
            t("spreadsheetExport.phone", { ns: "common" }),
          ],
          rows: rides.flatMap(({ ride, participants }) =>
            participants.map((person) => [
              termLabel,
              nameOf(ride),
              person.name,
              person.email,
              person.phone,
            ]),
          ),
        },
      ]
    },
    !term,
  )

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
      const { name } = item
      return {
        title: t("printChecklist.title"),
        headline: [
          name,
          ...(item.departureAt ? [formatDate(item.departureAt), formatTime(item.departureAt)] : []),
          item.departurePlace,
        ]
          .filter(Boolean)
          .join(" · "),
        context: `${eventName} · ${termLine({ ...data, name: data.termName })}`,
        detailHeading: t("printChecklist.phone"),
        footer: name,
        rows: data.participants.map(({ applicationId, name, phone }) => ({
          id: applicationId,
          name,
          detail: phone,
        })),
      }
    })
  }

  return (
    <div className="flex flex-col gap-6">
      <Seo title={t("title")} />
      <PrintChecklist checklist={checklist} />
      <SectionHeader
        isTitleHidden
        title={t("title")}
      />
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <ViewToggleGroup
            aria-label={t("views.label")}
            value={view}
            onValueChange={(value) => {
              if (value) setView(value)
            }}
          >
            <ViewToggleGroupItem value="connections">{t("views.connections")}</ViewToggleGroupItem>
            <ViewToggleGroupItem value="stay">{t("views.stay")}</ViewToggleGroupItem>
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
                    {t("add")}
                  </Button>
                ) : null
              }
            />
          ) : null}
        </div>
        <div className="flex">
          <Select
            value={term.termId}
            onValueChange={setTermId}
          >
            <ToolbarSelectTrigger label={t("termLabel")} />
            <SelectContent>
              {terms.map((item) => (
                <SelectItem
                  key={item.termId}
                  value={item.termId}
                >
                  {termDatesLine({ ...item, name: item.termName })}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      {view === "stay" ? (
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
