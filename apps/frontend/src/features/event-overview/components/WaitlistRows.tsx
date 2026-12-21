import { useState } from "react"
import { useQueries } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { ChevronDown, ChevronRight } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { useApplicationListLink } from "@/lib/application-detail-link"
import { formatDate } from "@/lib/date"
import { termLine } from "@/lib/term-label"

import type { ListedApplication } from "@/features/event-overview/api/applications"
import type { TermOccupancy } from "@/features/event-overview/api/occupancy"
import {
  substitutesQueryOptions,
  type Substitute,
  type SubstituteList,
} from "@/features/event-overview/api/substitutes"
import type { ApplicationsSearch } from "@/features/event-overview/lib/applications-search"

import { ConfirmSubstituteDialog, type SubstituteTaken } from "./SubstitutesPanel"

type Confirmation = {
  term: TermOccupancy
  list: SubstituteList
  substitute: Substitute
}

const freeBedKind = ({ list, substitute }: Confirmation) =>
  list.roomMode === "SHARED" ? "Shared" : substitute.gender === "FEMALE" ? "Female" : "Male"

// Figma (Design system v2): Náhradníci · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28045-17417 (360 px: 28045-17768)
export function WaitlistRows({
  eventId,
  rows,
  terms,
  filters,
  onConfirmed,
  onTaken,
}: {
  eventId: string
  rows: ListedApplication[]
  terms: TermOccupancy[]
  filters: ApplicationsSearch
  onConfirmed: () => void
  onTaken: (taken: SubstituteTaken) => void
}) {
  const { t } = useTranslation("eventOverview")
  const detailLink = useApplicationListLink(eventId, "substitutes", "terms")
  const availableTerms = terms.filter(
    (term) => term.free > 0 && (!filters.term || term.id === filters.term),
  )
  const lists = useQueries({
    queries: availableTerms.map((term) => substitutesQueryOptions(eventId, term.id)),
  })
  const [chosen, setChosen] = useState<Confirmation | null>(null)
  const byApplication = new Map<string, Confirmation[]>()
  lists.forEach(({ data: list }, index) => {
    const term = availableTerms[index]
    if (!list || !term) return
    for (const substitute of list.items) {
      const current = byApplication.get(substitute.applicationId) ?? []
      current.push({ term, list, substitute })
      byApplication.set(substitute.applicationId, current)
    }
  })

  return (
    <>
      <Card
        role="list"
        className="gap-0 divide-y overflow-hidden p-0"
      >
        {rows.map((row) => {
          const name = `${row.firstName} ${row.lastName}`
          const waitlisted = row.terms.filter(
            (term) => term.status === "WAITLISTED" && (!filters.term || term.id === filters.term),
          )
          const offers = byApplication.get(row.id) ?? []
          return (
            <Collapsible
              role="listitem"
              key={row.id}
              className="group relative grid gap-x-3 px-4 py-2 hover:bg-muted sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
            >
              <div className="min-w-0 wrap-anywhere">
                <div className="flex items-center gap-1">
                  <Link
                    {...detailLink(row.id)}
                    className="text-sm font-semibold underline-offset-2 after:absolute after:inset-0 hover:underline"
                  >
                    {name}
                    <ChevronRight
                      className="absolute top-4 right-3 size-4 text-muted-foreground"
                      aria-hidden
                    />
                  </Link>
                  <CollapsibleTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      className="relative"
                      aria-label={t("applications.participantInfo", { name })}
                    >
                      <ChevronDown
                        className="group-data-[state=open]:rotate-180"
                        aria-hidden
                      />
                    </Button>
                  </CollapsibleTrigger>
                </div>
                {waitlisted.map((term) => (
                  <p
                    key={term.id}
                    className="text-sm text-muted-foreground"
                  >
                    {termLine(term)}
                    {term.waitlistPosition === null
                      ? ""
                      : ` · ${t("applications.waitlistedPosition", { position: term.waitlistPosition })}`}
                  </p>
                ))}
                <CollapsibleContent className="relative py-1 text-sm text-muted-foreground">
                  <p>
                    {formatDate(row.birthDate)} ·{" "}
                    {t(row.gender === "FEMALE" ? "applications.female" : "applications.male")}
                  </p>
                  <p>{row.email}</p>
                  <p>{t("applications.receivedOn", { date: formatDate(row.submittedAt) })}</p>
                </CollapsibleContent>
              </div>
              {offers.length > 0 && (
                <div className="mr-5 flex flex-wrap items-center gap-2 max-sm:mt-2">
                  {offers.map((offer) => (
                    <div
                      key={offer.term.id}
                      className="flex items-center gap-2"
                    >
                      <Badge variant="success">
                        {t(`substitutes.free${freeBedKind(offer)}`, {
                          count: offer.list.freeBeds[offer.substitute.gender],
                        })}
                      </Badge>
                      <Button
                        variant="outline"
                        size="lg"
                        className="relative"
                        aria-label={`${t("substitutes.confirm")}: ${name} · ${termLine(offer.term)}`}
                        onClick={() => setChosen(offer)}
                      >
                        {t("substitutes.confirm")}
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </Collapsible>
          )
        })}
      </Card>
      {chosen && (
        <ConfirmSubstituteDialog
          {...chosen}
          eventId={eventId}
          onClose={() => setChosen(null)}
          onConfirmed={() => {
            setChosen(null)
            onConfirmed()
          }}
          onTaken={(taken) => {
            setChosen(null)
            onTaken(taken)
          }}
        />
      )}
    </>
  )
}
