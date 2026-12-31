import type { ReactNode } from "react"
import { useQuery, useQueryClient, type UseQueryResult } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import {
  Bus,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Clock,
  CreditCard,
  FileText,
  RefreshCw,
  type LucideIcon,
} from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { CapacityProgress } from "@/components/atoms/CapacityProgress"
import { CardGrid } from "@/components/molecules/CardGrid"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { OverCapacityTooltip } from "@/components/molecules/OverCapacityTooltip"
import { Alert, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { useOnPragueDayChange } from "@/hooks/useOnPragueDayChange"
import { formatDate } from "@/lib/date"
import { todayIsoInAppZone } from "@/lib/date-input"
import { useEventModules } from "@/lib/event-modules"
import { formatCzk } from "@/lib/money"
import { termLine } from "@/lib/term-label"

import { attentionQueryOptions, type Attention } from "@/features/event-overview/api/attention"
import { occupancyQueryOptions, type EventOccupancy } from "@/features/event-overview/api/occupancy"
import { FreedBedBanner } from "@/features/event-overview/components/FreedBedBanner"
import type { ApplicationsSearch } from "@/features/event-overview/lib/applications-search"

type Translate = ReturnType<typeof useTranslation<"eventOverview">>["t"]

/**
 * What needs the organizer's attention in an event: a card per kind of
 * work that links to the applications list filtered the same way the count was made, and the
 * occupancy of the terms. "Náhradníci k vyřešení" counts waitlisted applicants
 * the organizer can approve now: a free bed for them, in both evaluation modes (PO, 2026-11-07).
 */
// Figma v2: US-51 Co vyžaduje pozornost · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=20580-44169 (mobile 20580-44426).
export function EventOverview({
  eventId,
  isSetupIncomplete = false,
  setup,
}: {
  eventId: string
  isSetupIncomplete?: boolean
  /** Setup steps the event still needs before its link can be shared; shown above the cards. */
  setup?: ReactNode
}) {
  const { t } = useTranslation("eventOverview")
  const attention = useQuery({
    ...attentionQueryOptions(eventId),
    enabled: !isSetupIncomplete,
  })
  const occupancy = useQuery(occupancyQueryOptions(eventId))
  const client = useQueryClient()
  // A ride over capacity stops counting after the last day of its term.
  useOnPragueDayChange(async () => {
    const filters = { queryKey: attentionQueryOptions(eventId).queryKey }
    // A refetch joins a first load already on its way, which may carry yesterday's answer.
    await client.cancelQueries(filters)
    // Reset, not invalidate: yesterday's cards must not stay up until the answer arrives.
    await client.resetQueries(filters)
  })

  return (
    <div className="flex flex-col gap-4">
      {setup}
      <FreedBedBanner eventId={eventId} />
      {(!isSetupIncomplete && attention.isPending) || occupancy.isPending ? <LoadingState /> : null}
      {isSetupIncomplete ? (
        <p className="text-sm text-muted-foreground">{t("overview.setupIncomplete")}</p>
      ) : (
        <AttentionCards
          eventId={eventId}
          query={attention}
        />
      )}
      <Occupancy
        eventId={eventId}
        query={occupancy}
        canOpenApplications={!isSetupIncomplete}
      />
    </div>
  )
}

// Figma: Přehled s kartou Nedoručené e-maily · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28040-18612
function AttentionCards({ eventId, query }: { eventId: string; query: UseQueryResult<Attention> }) {
  const { t } = useTranslation("eventOverview")
  const { payments: hasPayments, documentsLogistics: hasTransport } = useEventModules(eventId)
  const { data, error, refetch } = query

  if (error) {
    return (
      <ErrorState
        title={t("attention.loadFailed")}
        error={error}
        onRetry={() => void refetch()}
      />
    )
  }
  if (!data) return null
  const cards = attentionCards(data, t).filter(
    (card) => (card.key !== "debt" || hasPayments) && (card.key !== "documents" || hasTransport),
  )
  const { failed, uncertain } = data.emailDeliveryIssues
  const issueCount = failed + uncertain
  const overCapacity = hasTransport ? data.transportOverCapacity.count : 0
  const isClear = issueCount === 0 && overCapacity === 0 && cards.every((card) => card.count === 0)
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-2xl font-semibold">{t("attention.heading")}</h2>
      {isClear && (
        <Alert
          role="status"
          className="border-border bg-status-success-bg"
        >
          <CheckCircle2
            aria-hidden
            className="text-status-success"
          />
          <AlertTitle>{t("attention.clear.title")}</AlertTitle>
        </Alert>
      )}
      <CardGrid className={isClear ? "items-stretch opacity-72" : "items-stretch"}>
        {cards.map((card) => (
          <AttentionCard
            key={card.key}
            eventId={eventId}
            icon={card.icon}
            title={card.title}
            search={card.search}
          >
            {card.body}
          </AttentionCard>
        ))}
        {overCapacity > 0 && (
          <AttentionCard
            eventId={eventId}
            icon={Bus}
            to={ROUTES.organizer.eventTransport}
            search={{ term: data.transportOverCapacity.termId ?? undefined }}
            title={t("attention.overCapacity.title", { count: overCapacity })}
          />
        )}
        <AttentionCard
          eventId={eventId}
          to={ROUTES.organizer.eventEmailDeliveryIssues}
          title={t("attention.emailDeliveryIssues.title", { count: issueCount })}
        >
          {t("attention.emailDeliveryIssues.body", { failed, uncertain })}
        </AttentionCard>
      </CardGrid>
    </section>
  )
}

// Figma (Design system v2): #62 Přehled akce · Chybějící dokumenty · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28437-187480 (360 px: 28437-188980)
function attentionCards(data: Attention, t: Translate) {
  return [
    {
      key: "toEvaluate",
      icon: ClipboardList,
      count: data.toEvaluateCount,
      title: t("attention.toEvaluate.title", { count: data.toEvaluateCount }),
      search: { status: "TO_EVALUATE" },
    },
    {
      key: "substitutes",
      icon: Clock,
      count: data.substituteCount,
      title: t("attention.substitutes.title", { count: data.substituteCount }),
      // The waitlist view (tab, order, freed-bed filling) with the free-bed filter, so the
      // list has as many rows as the card counts.
      search: { status: "WAITLISTED", waitlist: "FREE_BED" },
    },
    {
      key: "debt",
      icon: CreditCard,
      count: data.debt.debtorCount,
      title: t("attention.debt.title", { count: data.debt.debtorCount }),
      body: t("attention.debt.body", {
        overdue: data.debt.overdueCount,
        total: formatCzk(data.debt.totalDebtCzk),
      }),
      search: { payment: "DEBT" },
    },
    {
      key: "requests",
      icon: RefreshCw,
      count: data.changeRequestCount,
      title: t("attention.requests.title", { count: data.changeRequestCount }),
      search: { view: "CHANGE_REQUESTS" },
    },
    {
      key: "documents",
      icon: FileText,
      count: data.missingDocumentCount,
      title: t("attention.documents.title", { count: data.missingDocumentCount }),
      body: data.nearestDocumentDue
        ? t(
            data.nearestDocumentDue < todayIsoInAppZone()
              ? "attention.documents.bodyPassed"
              : "attention.documents.body",
            { date: formatDate(data.nearestDocumentDue) },
          )
        : t("attention.documents.bodyNoDue"),
      search: { document: "MISSING" },
    },
  ] satisfies {
    icon: LucideIcon
    key: string
    count: number
    title: string
    body?: string
    search: ApplicationsSearch
  }[]
}

/** The whole card links to the page matching its count. */
function AttentionCard({
  icon: Icon,
  eventId,
  title,
  search,
  to = ROUTES.organizer.eventApplications,
  children,
}: {
  eventId: string
  icon?: LucideIcon
  title: string
  to?:
    | typeof ROUTES.organizer.eventApplications
    | typeof ROUTES.organizer.eventEmailDeliveryIssues
    | typeof ROUTES.organizer.eventTransport
  search?: ApplicationsSearch
  children?: ReactNode
}) {
  return (
    <Link
      to={to}
      params={{ eventId }}
      search={search}
      className="group block lift rounded-lg outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid"
    >
      <Card className="h-full gap-2 rounded-lg p-3 md:p-4">
        <div className="flex items-center gap-2">
          {Icon && (
            <Icon
              aria-hidden
              className="size-6 shrink-0 text-primary dark:text-link"
            />
          )}
          <h3 className="min-w-0 flex-1 font-bold break-words">{title}</h3>
          <ChevronRight
            aria-hidden
            className="size-5 shrink-0 text-muted-foreground"
          />
        </div>
        {children && <p className="text-sm text-muted-foreground">{children}</p>}
      </Card>
    </Link>
  )
}

// Figma (Design system v2): Přehled akce · Obsazenost po termínech · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28384-117131
function Occupancy({
  eventId,
  query,
  canOpenApplications,
}: {
  eventId: string
  query: UseQueryResult<EventOccupancy>
  canOpenApplications: boolean
}) {
  const { t } = useTranslation("eventOverview")
  const { data, error, refetch } = query

  if (error) {
    return (
      <ErrorState
        title={t("capacity.loadFailed")}
        error={error}
        onRetry={() => void refetch()}
      />
    )
  }
  // An event without rooms has nothing to occupy; the setup block below says what is missing.
  if (!data || data.terms.every((term) => term.roomCount === 0)) return null
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-2xl font-semibold">{t("overview.occupancy")}</h2>
      <div className="grid gap-4 lg:grid-cols-2">
        {data.terms.map((term) => (
          <Card
            key={term.id}
            className="gap-3 rounded-lg p-3 shadow-none md:p-4"
          >
            <h3 className="text-lg font-semibold tracking-tight">{termLine(term)}</h3>
            <div className="flex flex-col gap-2">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-medium">{t("overview.occupied")}</span>
                <span className="flex items-center gap-1 font-semibold tabular-nums">
                  {term.confirmed + (term.team ?? 0)} / {term.capacity}
                  <OverCapacityTooltip excess={term.confirmed + (term.team ?? 0) - term.capacity} />
                </span>
              </div>
              <CapacityProgress
                confirmed={term.confirmed}
                team={term.team ?? 0}
                capacity={term.capacity}
                label={t("overview.occupied")}
              />
            </div>
            <dl className="grid grid-cols-2 gap-3">
              <div>
                <dt className="text-sm text-muted-foreground">{t("overview.freeBeds")}</dt>
                <dd className="font-semibold tabular-nums">{Math.max(0, term.free)}</dd>
              </div>
              <div>
                <dt className="text-sm text-muted-foreground">{t("capacity.waitlistedColumn")}</dt>
                <dd className="font-semibold tabular-nums">{term.waitlisted}</dd>
              </div>
            </dl>
            {canOpenApplications ? (
              <div className="grid gap-1 sm:grid-cols-2">
                <Button
                  asChild
                  variant="outline"
                >
                  <Link
                    to={ROUTES.organizer.eventApplications}
                    params={{ eventId }}
                    search={{ term: term.id }}
                  >
                    {t("overview.viewApplications")}
                  </Link>
                </Button>
                {term.waitlisted > 0 ? (
                  <Button
                    asChild
                    variant="outline"
                  >
                    <Link
                      to={ROUTES.organizer.eventApplications}
                      params={{ eventId }}
                      search={{ term: term.id, status: "WAITLISTED" }}
                    >
                      {t("overview.viewWaitlist")}
                    </Link>
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    disabled
                  >
                    {t("overview.viewWaitlist")}
                  </Button>
                )}
              </div>
            ) : null}
          </Card>
        ))}
      </div>
    </section>
  )
}
