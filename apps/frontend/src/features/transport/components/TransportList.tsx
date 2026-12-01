import { useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { Pencil, Plus, Trash2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Seo } from "@/components/atoms/Seo"
import { EmptyState } from "@/components/molecules/EmptyState"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { SectionActions } from "@/components/molecules/SectionActions"
import { SectionHeader } from "@/components/molecules/SectionHeader"
import { useSpreadsheetExport } from "@/components/molecules/SpreadsheetExportAction"
import { ToolbarSelectTrigger } from "@/components/molecules/ToolbarSelectTrigger"
import { ViewToggleGroup, ViewToggleGroupItem } from "@/components/molecules/ViewToggleGroup"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Select, SelectContent, SelectItem } from "@/components/ui/select"
import { termDatesLine } from "@/lib/term-label"

import {
  eventTransportQueryOptions,
  transportParticipantsQueryOptions,
  type TransportKind,
  type TransportSummary,
} from "@/features/transport/api/transport"
import { DeleteTransportDialog } from "@/features/transport/components/DeleteTransportDialog"
import { StayChanges } from "@/features/transport/components/StayChanges"
import { TransportDialog } from "@/features/transport/components/TransportDialog"
import { departureText } from "@/features/transport/lib/departure"

type Editor = { kind: TransportKind; transport?: TransportSummary }

// Transport of an event, term by term: the ways to get there with their participants. Pick a term,
// a card per way, add / edit in a dialog, delete after a warning.
// Figma v2: #736 Transport export · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27793-125210 (360 px: 28024-24145)
// Figma v2: US-65 Přehled dopravy · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=21206-63432 (360 px: node-id=21206-63636)
// Figma: #661 Přepínač pohledů · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27803-7299
export function TransportList({ eventId }: { eventId: string }) {
  const { t } = useTranslation(["transport", "common"])
  const client = useQueryClient()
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
  const { terms } = query.data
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

  const actions = (item: TransportSummary) => (
    <div className="flex justify-end gap-1">
      <Button
        variant="ghost"
        size="icon-lg"
        aria-label={t("editOf", { name: nameOf(item) })}
        onClick={() => {
          setEditor({ kind: item.kind, transport: item })
        }}
      >
        <Pencil />
      </Button>
      <Button
        variant="ghost"
        size="icon-lg"
        aria-label={t("deleteOf", { name: nameOf(item) })}
        onClick={() => {
          setDeleting(item)
        }}
      >
        <Trash2 />
      </Button>
    </div>
  )

  return (
    <div className="flex flex-col gap-6">
      <Seo title={t("title")} />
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
                <Button
                  size="lg"
                  onClick={() => {
                    setEditor({ kind: "SCHEDULED" })
                  }}
                >
                  <Plus aria-hidden />
                  {t("add")}
                </Button>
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
        <section
          aria-label={t("listTitle")}
          className="flex flex-col gap-6"
        >
          {term.transports.length ? (
            <ul className="grid gap-4 md:grid-cols-2">
              {term.transports.map((item) => (
                <li key={item.id}>
                  <Card className="min-w-0 gap-2 p-3">
                    <div className="flex items-start gap-2">
                      <Accordion
                        type="single"
                        collapsible
                        className="min-w-0 flex-1"
                      >
                        <AccordionItem value={item.id}>
                          <AccordionTrigger className="min-h-11 items-center gap-2 py-2">
                            <span className="grid min-w-0 gap-1">
                              <span className="text-base font-semibold wrap-anywhere">
                                {nameOf(item)}
                              </span>
                              <span className="flex flex-wrap gap-x-3 gap-y-1 text-sm tabular-nums">
                                {item.departureAt ? <span>{whenOf(item)}</span> : null}
                                <span>{t("chosenBy", { count: item.participantsCount })}</span>
                              </span>
                            </span>
                          </AccordionTrigger>
                          <AccordionContent className="pb-2">
                            {item.departurePlace ? (
                              <dl className="mb-2">
                                <dt className="text-muted-foreground">{t("placeColumn")}</dt>
                                <dd className="wrap-anywhere">{item.departurePlace}</dd>
                              </dl>
                            ) : null}
                            <Button
                              asChild
                              variant="outline"
                              size="lg"
                              className="h-auto min-h-11 max-w-full whitespace-normal"
                            >
                              <Link
                                to={ROUTES.organizer.eventTransportParticipants}
                                params={{ eventId, transportId: item.id }}
                                aria-label={t("showParticipantsOf", { name: nameOf(item) })}
                              >
                                {t("showParticipants")}
                              </Link>
                            </Button>
                          </AccordionContent>
                        </AccordionItem>
                      </Accordion>
                      {actions(item)}
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState message={t("empty")} />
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
