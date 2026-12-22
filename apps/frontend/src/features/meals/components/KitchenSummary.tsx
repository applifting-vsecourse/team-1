import type { ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link, useNavigate, useSearch } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { CARD_GRID_WIDE, CardGrid } from "@/components/molecules/CardGrid"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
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
import { Badge } from "@/components/ui/badge"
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
import { useApplicationListLink } from "@/lib/application-detail-link"
import { termDatesLine } from "@/lib/term-label"
import { cn } from "@/lib/utils"

import { kitchenSummaryQueryOptions, type KitchenTerm } from "@/features/meals/api/meals"
import { useKitchenPrint } from "@/features/meals/hooks/useKitchenPrint"
import { useKitchenSpreadsheetExport } from "@/features/meals/hooks/useKitchenSpreadsheetExport"
import { getKitchenParticipantNotes } from "@/features/meals/lib/kitchen-participant-notes"

import { KitchenDailyMeals } from "./KitchenDailyMeals"
import { AddScheduledMeal, MealScheduleEditor } from "./MealScheduleEditor"
import { OrganizerMealRoster } from "./OrganizerMealDetails"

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
  isSensitive = false,
  children,
}: {
  title: string
  count?: number
  className?: string
  /** Names restrictions: left out of a print that was not recorded. */
  isSensitive?: boolean
  children: ReactNode
}) {
  const { t } = useTranslation("meals")

  return (
    <Card
      data-sensitive={isSensitive ? "" : undefined}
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
          <AccordionTrigger className="min-h-control items-center px-4 text-lg font-semibold hover:no-underline [&>svg]:size-5 [&>svg]:translate-y-0 [&>svg]:text-foreground">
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
function ParticipantNotes({ eventId, term }: { eventId: string; term: KitchenTerm }) {
  const { t } = useTranslation("meals")
  const people = getKitchenParticipantNotes(term)
  const team = term.team ?? []
  const detailLink = useApplicationListLink(eventId, "meals", "meals")
  return (
    <KitchenSection
      title={t("kitchen.participantNotesTitle")}
      isSensitive
      className={cn(CARD_GRID_WIDE, people.length + team.length === 0 && "print:hidden")}
    >
      {people.length + team.length > 0 && (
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
                <TableCell className="relative align-top font-medium wrap-anywhere whitespace-normal max-sm:text-lg">
                  <Link
                    {...detailLink(person.applicationId)}
                    className="text-link underline after:absolute after:inset-0 print:text-black"
                  >
                    {person.firstName} {person.lastName}
                  </Link>
                </TableCell>
                <TableCell className="space-y-1 text-sm wrap-anywhere whitespace-pre-line text-muted-foreground">
                  {person.allergies && <p>{person.allergies}</p>}
                  {person.specialRequest && <p>{person.specialRequest}</p>}
                </TableCell>
              </TableRow>
            ))}
            {team.map((member) => (
              <TableRow
                key={`team-${member.name}`}
                className="max-sm:flex max-sm:flex-col max-sm:border-0"
              >
                <TableCell className="align-top font-medium wrap-anywhere whitespace-normal max-sm:text-lg">
                  {member.name}
                  <Badge
                    variant="secondary"
                    className="ml-2 align-middle"
                  >
                    {t("kitchen.teamBadge")}
                  </Badge>
                </TableCell>
                <TableCell className="space-y-1 text-sm wrap-anywhere whitespace-pre-line text-muted-foreground">
                  {term.options
                    .filter((option) => member.optionIds.includes(option.id))
                    .map((option) => (
                      <p key={option.id}>{option.name}</p>
                    ))}
                  {member.allergies && <p>{member.allergies}</p>}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </KitchenSection>
  )
}

// Figma (Design system v2): Kitchen export · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27789-254760 (360 px: 28024-23819)
export function KitchenSummary({ eventId, eventName }: { eventId: string; eventName: string }) {
  const { t } = useTranslation("meals")
  const {
    termId,
    mealView: view = "summary",
    grouping = "participant",
  } = useSearch({ strict: false })
  const navigate = useNavigate()
  const detailLink = useApplicationListLink(eventId, "meals", "meals")
  const { data, isPending, fetchStatus, error, refetch } = useQuery({
    ...kitchenSummaryQueryOptions(
      eventId,
      view === "summary" ? (termId ?? undefined) : undefined,
      view === "summary",
    ),
    enabled: view !== "schedule",
  })
  // The merged table per participant is the drawn default (24969-10806); by category stays a choice.
  const isByParticipant = grouping === "participant"

  const term = data?.find((entry) => entry.termId === termId) ?? data?.[0]
  const isAwaitingSummary = view === "summary" && fetchStatus !== "idle"
  const outputTerm =
    view === "summary" && !isAwaitingSummary && !error && term?.snapshotProof ? term : undefined
  const spreadsheet = useKitchenSpreadsheetExport(eventId, outputTerm)
  const { print, isPrintRecorded } = useKitchenPrint(eventId, outputTerm)

  return (
    <section
      className={cn(
        "flex min-w-0 flex-col gap-6",
        // A print the browser menu starts cannot wait for the record: it leaves the restrictions out.
        !isPrintRecorded && "print:[&_[data-sensitive]]:hidden",
      )}
      data-print-area
    >
      <div className="contents print:hidden">
        <SectionHeader
          isTitleHidden
          title={t("kitchen.title")}
        />
      </div>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center print:hidden">
        <ViewToggleGroup
          isGrid
          aria-label={t("kitchen.viewLabel")}
          value={view}
          onValueChange={(next) => {
            // Pressing the active view again must not leave the group empty.
            if (next === "summary" || next === "schedule" || next === "edit") {
              void navigate({
                to: ".",
                resetScroll: false,
                search: (previous) => ({
                  ...previous,
                  mealView: next === "summary" ? undefined : next,
                }),
                replace: true,
              })
            }
          }}
        >
          <ViewToggleGroupItem value="summary">{t("kitchen.summaryView")}</ViewToggleGroupItem>
          <ViewToggleGroupItem value="schedule">{t("schedule.view")}</ViewToggleGroupItem>
          <ViewToggleGroupItem value="edit">{t("edit.view")}</ViewToggleGroupItem>
        </ViewToggleGroup>
        {view === "schedule" ? (
          <SectionActions primary={<AddScheduledMeal eventId={eventId} />} />
        ) : (
          <SectionActions
            className="max-lg:[&_button[data-size=lg]]:px-1 max-lg:[&_button[data-size=lg]]:whitespace-normal"
            pinnedSecondary={outputTerm ? spreadsheet.button : undefined}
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
              outputTerm ? (
                <Button
                  size="lg"
                  variant="outline"
                  onClick={print}
                >
                  {t("kitchen.print")}
                </Button>
              ) : undefined
            }
          />
        )}
      </div>
      {view === "schedule" ? (
        <MealScheduleEditor eventId={eventId} />
      ) : error ? (
        <ErrorState
          title={t("kitchen.title")}
          error={error}
          onRetry={() => void refetch()}
        />
      ) : isPending || isAwaitingSummary ? (
        <LoadingState />
      ) : term && data ? (
        <>
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center print:hidden">
            <Select
              value={term.termId}
              onValueChange={(next) => {
                void navigate({
                  to: ".",
                  resetScroll: false,
                  search: (previous) => ({
                    ...previous,
                    termId: next,
                    q: undefined,
                    diet: undefined,
                  }),
                  replace: true,
                })
              }}
            >
              <ToolbarSelectTrigger label={t("kitchen.termLabel")} />
              <SelectContent>
                {data.map((entry) => (
                  <SelectItem
                    key={entry.termId}
                    value={entry.termId}
                  >
                    {termDatesLine(entry)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <KitchenDailyMeals
            term={term}
            eventName={eventName}
            className={view === "edit" ? "hidden print:block" : undefined}
          />
          {view === "edit" && (
            <h2 className="text-lg font-semibold tabular-nums print:hidden">
              {t("kitchen.confirmed", { count: term.total })}
            </h2>
          )}
          {view === "summary" ? (
            <Select
              value={grouping}
              onValueChange={(next) => {
                if (next === "participant" || next === "category") {
                  void navigate({
                    to: ".",
                    resetScroll: false,
                    search: (previous) => ({
                      ...previous,
                      grouping: next === "participant" ? undefined : next,
                    }),
                    replace: true,
                  })
                }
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
          <CardGrid
            className={cn(
              // Each card keeps its own height; in print the column of cards takes the full width.
              "print:flex print:flex-col print:items-stretch",
              view === "edit" && "lg:grid-cols-1",
            )}
          >
            {view === "edit" ? (
              <OrganizerMealRoster
                key={term.termId}
                eventId={eventId}
                termId={term.termId}
              />
            ) : isByParticipant ? (
              <ParticipantNotes
                eventId={eventId}
                term={term}
              />
            ) : (
              <>
                <KitchenSection
                  title={t("kitchen.allergiesTitle")}
                  isSensitive
                  count={term.allergies.length}
                >
                  {term.allergies.length > 0 ? (
                    <KitchenTable head={[t("kitchen.nameColumn"), t("kitchen.allergiesColumn")]}>
                      {term.allergies.map((entry) => (
                        <TableRow key={entry.applicationId}>
                          <TableCell className="wrap-anywhere whitespace-normal">
                            <Link
                              {...detailLink(entry.applicationId)}
                              className="text-link underline print:text-black"
                            >
                              {entry.firstName} {entry.lastName}
                            </Link>
                          </TableCell>
                          <TableCell className="wrap-anywhere whitespace-pre-line">
                            {entry.allergies}
                          </TableCell>
                        </TableRow>
                      ))}
                    </KitchenTable>
                  ) : null}
                </KitchenSection>
                {(term.team ?? []).length > 0 ? (
                  <KitchenSection
                    title={t("kitchen.teamTitle")}
                    isSensitive
                    count={(term.team ?? []).length}
                  >
                    <KitchenTable head={[t("kitchen.nameColumn"), t("kitchen.restrictionsColumn")]}>
                      {(term.team ?? []).map((member) => (
                        <TableRow key={member.name}>
                          <TableCell className="wrap-anywhere whitespace-normal">
                            {member.name}
                          </TableCell>
                          <TableCell className="wrap-anywhere whitespace-pre-line">
                            {[
                              ...term.options
                                .filter((option) => member.optionIds.includes(option.id))
                                .map((option) => option.name),
                              member.allergies,
                            ]
                              .filter(Boolean)
                              .join("\n")}
                          </TableCell>
                        </TableRow>
                      ))}
                    </KitchenTable>
                  </KitchenSection>
                ) : null}
                {term.specialRequests.length > 0 ? (
                  <KitchenSection
                    title={t("kitchen.specialRequestsTitle")}
                    isSensitive
                    count={term.specialRequests.length}
                  >
                    <KitchenTable head={[t("kitchen.nameColumn"), t("kitchen.requestColumn")]}>
                      {term.specialRequests.map((entry) => (
                        <TableRow key={entry.applicationId}>
                          <TableCell className="wrap-anywhere whitespace-normal">
                            <Link
                              {...detailLink(entry.applicationId)}
                              className="text-link underline print:text-black"
                            >
                              {entry.firstName} {entry.lastName}
                            </Link>
                          </TableCell>
                          <TableCell className="wrap-anywhere whitespace-pre-line">
                            {entry.specialRequest}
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
