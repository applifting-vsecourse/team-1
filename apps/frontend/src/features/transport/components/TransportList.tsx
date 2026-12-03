import { useState } from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { Ellipsis, Plus } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Seo } from "@/components/atoms/Seo"
import { EmptyState } from "@/components/molecules/EmptyState"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { PrintChecklist } from "@/components/molecules/PrintChecklist"
import { SectionActions, sectionMenuItemClassName } from "@/components/molecules/SectionActions"
import { SectionHeader } from "@/components/molecules/SectionHeader"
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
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
import { TransportDialog } from "@/features/transport/components/TransportDialog"
import { departureText } from "@/features/transport/lib/departure"

type Editor = { kind: TransportKind; transport?: TransportSummary }

// Transport of an event, term by term: the ways to get there with their participants. Pick a term,
// a card per way, add / edit in a dialog, delete after a warning.
// Figma v2: US-65 Přehled dopravy · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=21206-63432 (360 px: node-id=21206-63636)
// Figma (Design system v2): #55 Doprava · Vytisknout seznam spoje · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27789-254901 (360 px: 27789-254932)
// Figma: #661 Přepínač pohledů · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27803-7299
export function TransportList({ eventId }: { eventId: string }) {
  const { t } = useTranslation("transport")
  const client = useQueryClient()
  const { checklist, isPreparing, print } = usePrintChecklist()
  const query = useQuery(eventTransportQueryOptions(eventId))
  const [view, setView] = useState("connections")
  const [termId, setTermId] = useState<string | null>(null)
  const [editor, setEditor] = useState<Editor | null>(null)
  const [deleting, setDeleting] = useState<TransportSummary | null>(null)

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
  const term = terms.find((item) => item.termId === termId) ?? terms[0]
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
  const nameOf = (item: TransportSummary) => (item.kind === "OWN" ? t("own") : item.name)
  const whenOf = (item: TransportSummary) =>
    item.departureAt ? departureText(item.departureAt, t("at")) : null
  const copyable = terms
    .filter((item) => item.termId !== term.termId)
    .flatMap((item) => item.transports.filter((transport) => transport.kind === "SCHEDULED"))

  const printTransport = (item: TransportSummary) => {
    void print(async () => {
      const data = await client.fetchQuery({
        ...transportParticipantsQueryOptions(eventId, item.id, true),
        staleTime: 0,
      })
      const name = nameOf(item)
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
                      <DropdownMenu modal={false}>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon-lg"
                            aria-label={t("printChecklist.actions", { name: nameOf(item) })}
                          >
                            <Ellipsis aria-hidden />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                          align="end"
                          className="min-w-56"
                        >
                          <DropdownMenuItem
                            className={sectionMenuItemClassName}
                            onSelect={() => setEditor({ kind: item.kind, transport: item })}
                          >
                            {t("actionsEdit")}
                          </DropdownMenuItem>
                          {item.kind === "SCHEDULED" && (
                            <DropdownMenuItem
                              className={sectionMenuItemClassName}
                              disabled={isPreparing}
                              onSelect={() => printTransport(item)}
                            >
                              {t("printChecklist.action")}
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuItem
                            className={sectionMenuItemClassName}
                            variant="destructive"
                            onSelect={() => setDeleting(item)}
                          >
                            {t("actionsDelete")}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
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
