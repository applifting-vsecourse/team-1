import { useState, type ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { CardGrid } from "@/components/molecules/CardGrid"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { SectionActions, sectionMenuItemClassName } from "@/components/molecules/SectionActions"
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
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { Select, SelectContent, SelectItem } from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatDate, formatTime } from "@/lib/date"
import { termLine } from "@/lib/term-label"
import { cn } from "@/lib/utils"

import { kitchenSummaryQueryOptions, type KitchenTerm } from "@/features/meals/api/meals"

import { OrganizerMealRoster } from "./OrganizerMealDetails"

/** Keep all the kitchen's notes for the same application together, also for namesakes. */
function participantNotes(term: KitchenTerm) {
  const people = new Map<
    string,
    {
      applicationId: string
      firstName: string
      lastName: string
      email: string
      phone: string | null
      allergies?: string
      specialRequest?: string
      lateArrival?: string | null
      earlyDeparture?: string | null
    }
  >()
  for (const entry of [...term.allergies, ...term.specialRequests, ...term.stays]) {
    people.set(entry.applicationId, { ...people.get(entry.applicationId), ...entry })
  }
  return Array.from(people.values())
}

/** `13. 7. 2027 10:30` — the wall time as the participant entered it. */
const when = (wall: string) => `${formatDate(wall)} ${formatTime(wall)}`

/** A small table inside a section: the header row names the columns, the cells wrap on a phone. */
function KitchenTable({
  head,
  isLastRight = false,
  children,
}: {
  head: string[]
  /** The last column holds numbers, aligned right. */
  isLastRight?: boolean
  children: ReactNode
}) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          {head.map((label, index) => (
            <TableHead
              key={label}
              className={cn(
                isLastRight && "md:h-14 md:px-4",
                isLastRight && index === head.length - 1 && "text-right",
              )}
            >
              {label}
            </TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>{children}</TableBody>
    </Table>
  )
}

/**
 * One collapsible section of the summary: open by default, collapsed per view only. In print it is
 * always open and has no chevron (the closed content is hidden by a class, so print can undo it).
 */
function KitchenSection({
  title,
  count,
  className,
  children,
}: {
  title: string
  count?: number
  className?: string
  children: ReactNode
}) {
  const { t } = useTranslation("meals")

  return (
    <Card
      className={cn(
        "gap-0 p-0 [&_[data-slot=accordion-content][data-state=closed]]:hidden print:[&_[data-slot=accordion-content][data-state=closed]]:block print:[&_[data-slot=accordion-trigger]>svg]:hidden [&:has([data-slot=accordion-content][data-state=closed])]:self-start print:[&:has([data-slot=accordion-content][data-state=closed])]:self-stretch",
        className,
      )}
    >
      <Accordion
        type="multiple"
        defaultValue={["section"]}
      >
        <AccordionItem
          value="section"
          className="border-b-0"
        >
          <AccordionTrigger className="min-h-11 items-center px-4 text-lg font-semibold hover:no-underline [&>svg]:size-5 [&>svg]:translate-y-0 [&>svg]:text-foreground">
            {count === undefined ? title : t("kitchen.sectionTitle", { title, count })}
          </AccordionTrigger>
          <AccordionContent
            className="flex flex-col gap-4 px-4 text-base"
            forceMount
          >
            {children}
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </Card>
  )
}

// Figma v2: US-143 souhrn pro kuchyni · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=24969-10806 (mobile 24969-12256).
function ParticipantNotes({ term }: { term: KitchenTerm }) {
  const { t } = useTranslation("meals")
  const people = participantNotes(term)
  return (
    <KitchenSection title={t("kitchen.participantNotesTitle")}>
      {people.length > 0 && (
        <Table aria-label={t("kitchen.participantNotesTitle")}>
          <TableHeader className="max-sm:sr-only">
            <TableRow>
              <TableHead>{t("kitchen.personDiet")}</TableHead>
              <TableHead>{t("kitchen.notes")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {people.map((person) => (
              <TableRow
                key={person.applicationId}
                className="max-sm:flex max-sm:flex-col max-sm:border-0"
              >
                <TableCell className="align-top font-medium wrap-anywhere whitespace-normal max-sm:text-lg">
                  {person.firstName} {person.lastName}
                </TableCell>
                <TableCell className="space-y-1 text-sm wrap-anywhere whitespace-pre-line text-muted-foreground">
                  {person.allergies && <p>{person.allergies}</p>}
                  {person.specialRequest && <p>{person.specialRequest}</p>}
                  {person.lateArrival && (
                    <p>{t("kitchen.arrival", { when: when(person.lateArrival) })}</p>
                  )}
                  {person.earlyDeparture && (
                    <p>{t("kitchen.departure", { when: when(person.earlyDeparture) })}</p>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </KitchenSection>
  )
}

// Figma v2: #736 Kitchen export · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27789-254760 (360 px: 28024-23819)
export function KitchenSummary({ eventId }: { eventId: string }) {
  const { t } = useTranslation(["meals", "common"])
  const { data, isPending, error, refetch } = useQuery(kitchenSummaryQueryOptions(eventId))
  const [termId, setTermId] = useState<string | null>(null)

  // Two views: what the kitchen gets and editing the participants' meals. How the summary is grouped
  // is a choice inside it, not a view (https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27922-126801).
  const [view, setView] = useState<"summary" | "edit">("summary")
  // The merged table per participant is the drawn default (24969-10806); by category stays a choice.
  const [grouping, setGrouping] = useState<"participant" | "category">("participant")
  const isByParticipant = grouping === "participant"

  const term = data?.find((entry) => entry.termId === termId) ?? data?.[0]
  const spreadsheet = useSpreadsheetExport(
    t("kitchen.summaryView"),
    () => {
      if (!term) return []
      const termLabel = termLine(term)
      const email = t("spreadsheetExport.email", { ns: "common" })
      const phone = t("spreadsheetExport.phone", { ns: "common" })
      const termHeader = t("kitchen.termLabel")
      const name = t("kitchen.nameColumn")
      return [
        {
          sheet: t("spreadsheetExport.portions", { ns: "common" }),
          headers: [termHeader, t("kitchen.optionColumn"), t("kitchen.portions")],
          rows: [
            [termLabel, t("kitchen.regular"), term.regular],
            ...term.options.map((option) => [termLabel, option.name, option.count]),
          ],
        },
        {
          sheet: t("spreadsheetExport.participants", { ns: "common" }),
          headers: [
            termHeader,
            name,
            t("kitchen.allergiesColumn"),
            t("kitchen.requestColumn"),
            t("kitchen.arrivalColumn"),
            t("kitchen.departureColumn"),
            email,
            phone,
          ],
          rows: participantNotes(term).map((person) => [
            termLabel,
            `${person.firstName} ${person.lastName}`,
            person.allergies,
            person.specialRequest,
            person.lateArrival ? when(person.lateArrival) : null,
            person.earlyDeparture ? when(person.earlyDeparture) : null,
            person.email,
            person.phone,
          ]),
        },
      ]
    },
    !term,
  )

  if (isPending) return <LoadingState />
  if (error) {
    return (
      <ErrorState
        title={t("kitchen.title")}
        error={error}
        onRetry={() => void refetch()}
      />
    )
  }

  return (
    <section
      className="flex min-w-0 flex-col gap-6"
      data-print-area
    >
      <SectionHeader
        isTitleHidden
        title={t("kitchen.title")}
      />
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center print:hidden">
        {term ? (
          <ViewToggleGroup
            aria-label={t("kitchen.viewLabel")}
            value={view}
            onValueChange={(next) => {
              // Pressing the active view again must not leave the group empty.
              if (next === "summary" || next === "edit") setView(next)
            }}
          >
            <ViewToggleGroupItem value="summary">{t("kitchen.summaryView")}</ViewToggleGroupItem>
            <ViewToggleGroupItem value="edit">{t("edit.view")}</ViewToggleGroupItem>
          </ViewToggleGroup>
        ) : null}
        <SectionActions
          className="max-lg:[&_button[data-size=lg]]:px-1 max-lg:[&_button[data-size=lg]]:whitespace-normal"
          pinnedSecondary={term && view === "summary" ? spreadsheet.button : undefined}
          secondary={
            <Button
              asChild
              variant="outline"
              size="lg"
            >
              <Link
                to={ROUTES.organizer.eventMealOptions}
                params={{ eventId }}
              >
                {t("kitchen.setUpOptions")}
              </Link>
            </Button>
          }
          menu={
            <DropdownMenuItem
              asChild
              className={sectionMenuItemClassName}
            >
              <Link
                to={ROUTES.organizer.eventMealOptions}
                params={{ eventId }}
              >
                {t("kitchen.setUpOptions")}
              </Link>
            </DropdownMenuItem>
          }
          primary={
            term && view === "summary" ? (
              <Button
                size="lg"
                variant="outline"
                onClick={() => window.print()}
              >
                {t("kitchen.print")}
              </Button>
            ) : undefined
          }
        />
      </div>
      {term ? (
        <>
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <Select
              value={term.termId}
              onValueChange={setTermId}
            >
              <ToolbarSelectTrigger label={t("kitchen.termLabel")} />
              <SelectContent>
                {data.map((entry) => (
                  <SelectItem
                    key={entry.termId}
                    value={entry.termId}
                  >
                    {termLine(entry)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {view === "summary" ? (
              <Select
                value={grouping}
                onValueChange={(next) => {
                  if (next === "participant" || next === "category") setGrouping(next)
                }}
              >
                <ToolbarSelectTrigger
                  label={t("kitchen.groupBy")}
                  className="print:hidden"
                />
                <SelectContent>
                  <SelectItem value="participant">{t("kitchen.byParticipant")}</SelectItem>
                  <SelectItem value="category">{t("kitchen.bySection")}</SelectItem>
                </SelectContent>
              </Select>
            ) : null}
          </div>
          {/* F9: the count heads the cards like the count in Přihlášky, not a card of its own. */}
          <h2 className="text-lg font-semibold tabular-nums">
            {t("kitchen.confirmed", { count: term.total })}
          </h2>
          <CardGrid
            className={cn(
              "items-stretch print:flex print:flex-col",
              view === "edit" && "lg:grid-cols-1",
            )}
          >
            <KitchenSection title={t("kitchen.countsTitle")}>
              <KitchenTable
                head={[t("kitchen.optionColumn"), t("kitchen.portions")]}
                isLastRight
              >
                {[
                  { id: "regular", name: t("kitchen.regular"), count: term.regular },
                  ...term.options,
                ].map((option) => (
                  <TableRow
                    key={option.id}
                    className="md:h-[84px]"
                  >
                    <TableCell className="wrap-anywhere whitespace-normal md:p-4 md:text-base">
                      {option.name}
                    </TableCell>
                    <TableCell className="text-right text-sm text-muted-foreground tabular-nums md:w-40 md:p-4">
                      {option.count}
                    </TableCell>
                  </TableRow>
                ))}
              </KitchenTable>
              <p className="text-muted-foreground">{t("kitchen.overlapNote")}</p>
            </KitchenSection>
            {view === "edit" ? (
              <>
                <OrganizerMealRoster
                  key={term.termId}
                  eventId={eventId}
                  termId={term.termId}
                />
                <div className="hidden print:order-first print:block">
                  <ParticipantNotes term={term} />
                </div>
              </>
            ) : isByParticipant ? (
              <ParticipantNotes term={term} />
            ) : (
              <>
                <KitchenSection
                  title={t("kitchen.allergiesTitle")}
                  count={term.allergies.length}
                >
                  {term.allergies.length > 0 ? (
                    <KitchenTable head={[t("kitchen.nameColumn"), t("kitchen.allergiesColumn")]}>
                      {term.allergies.map((entry) => (
                        <TableRow key={entry.applicationId}>
                          <TableCell className="wrap-anywhere whitespace-normal">
                            {entry.firstName} {entry.lastName}
                          </TableCell>
                          <TableCell className="wrap-anywhere whitespace-pre-line">
                            {entry.allergies}
                          </TableCell>
                        </TableRow>
                      ))}
                    </KitchenTable>
                  ) : null}
                </KitchenSection>
                {term.specialRequests.length > 0 ? (
                  <KitchenSection
                    title={t("kitchen.specialRequestsTitle")}
                    count={term.specialRequests.length}
                  >
                    <KitchenTable head={[t("kitchen.nameColumn"), t("kitchen.requestColumn")]}>
                      {term.specialRequests.map((entry) => (
                        <TableRow key={entry.applicationId}>
                          <TableCell className="wrap-anywhere whitespace-normal">
                            {entry.firstName} {entry.lastName}
                          </TableCell>
                          <TableCell className="wrap-anywhere whitespace-pre-line">
                            {entry.specialRequest}
                          </TableCell>
                        </TableRow>
                      ))}
                    </KitchenTable>
                  </KitchenSection>
                ) : null}
                {term.stays.length > 0 ? (
                  // Figma (Design system v2): US-143 Organizátor · Souhrn pro kuchyni · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=24969-10806 (mobile 24969-12256)
                  <KitchenSection
                    title={t("kitchen.staysTitle")}
                    count={term.stays.length}
                  >
                    <KitchenTable
                      head={[
                        t("kitchen.nameColumn"),
                        t("kitchen.arrivalColumn"),
                        t("kitchen.departureColumn"),
                      ]}
                    >
                      {term.stays.map((entry) => (
                        <TableRow key={entry.applicationId}>
                          <TableCell className="wrap-anywhere whitespace-normal">
                            {entry.firstName} {entry.lastName}
                          </TableCell>
                          <TableCell className="wrap-anywhere whitespace-normal">
                            {entry.lateArrival ? when(entry.lateArrival) : "–"}
                          </TableCell>
                          <TableCell className="wrap-anywhere whitespace-normal">
                            {entry.earlyDeparture ? when(entry.earlyDeparture) : "–"}
                          </TableCell>
                        </TableRow>
                      ))}
                    </KitchenTable>
                  </KitchenSection>
                ) : null}
              </>
            )}
          </CardGrid>
        </>
      ) : null}
    </section>
  )
}
