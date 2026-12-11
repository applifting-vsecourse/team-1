import { useId, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { ArrowUpRight, CircleCheck, TriangleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { CopyButton } from "@/components/atoms/CopyButton"
import { CARD_GRID_WIDE, CardGrid } from "@/components/molecules/CardGrid"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { TaskCard } from "@/components/molecules/TaskCard"
import { Alert, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

import { eventQueryOptions, type OrganizerEvent } from "@/features/events/api/events"
import { applicationLink } from "@/features/events/lib/application-link"

/**
 * The event overview under the event header: either the steps still missing before the application
 * link works (the „Příprava přihlášky“ card) or the link itself with its copy button; a toast
 * confirms the copy. Once every term has started there is neither, only the line saying so (D-271).
 */
// Figma (Design system v2): #916 / Přehled · přihlašování uzavřeno · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28040-17742 (mobile 28040-18321)
// Figma v2: US-13 Přehled akce · Termíny, ceny a sdílení · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=15409-10508 (mobile 15409-10575)
export function EventSetup({ eventId }: { eventId: string }) {
  const { t } = useTranslation("events")
  const { data: event, isPending, error, refetch } = useQuery(eventQueryOptions(eventId))

  if (isPending) return <LoadingState />
  if (error) {
    return (
      <ErrorState
        title={t("overview.errorTitle")}
        error={error}
        onRetry={() => void refetch()}
      />
    )
  }

  if (event.allTermsStarted) {
    return (
      <Alert role="status">
        <TriangleAlert aria-hidden />
        <AlertTitle>{t("overview.allTermsStarted")}</AlertTitle>
      </Alert>
    )
  }

  const link = applicationLink(event.publicToken)

  return (
    <CardGrid>
      {event.applicationsOpen ? (
        <ShareLink
          key={link}
          link={link}
        />
      ) : (
        <MissingSteps event={event} />
      )}
    </CardGrid>
  )
}

function ShareLink({ link }: { link: string }) {
  const { t } = useTranslation("events")
  const headingId = useId()
  const [isCopied, setIsCopied] = useState(false)

  return (
    <Card className={`${CARD_GRID_WIDE} gap-3 p-6`}>
      <h2
        id={headingId}
        className="text-xl font-semibold tracking-tight"
      >
        {t("overview.ready.title")}
      </h2>
      <div className="flex flex-wrap items-center gap-2">
        <Input
          readOnly
          aria-labelledby={headingId}
          value={link.replace(/^https?:\/\//, "")}
          className="min-w-0 flex-1 basis-60"
          onFocus={(event) => event.currentTarget.select()}
        />
        <CopyButton
          value={link}
          label={t("overview.copyLink")}
          successMessage={t("overview.copied")}
          errorMessage={t("overview.copyFailed")}
          onCopyResult={setIsCopied}
        />
        <Button
          asChild
          variant="ghost"
        >
          <a
            href={link}
            target="_blank"
            rel="noreferrer"
          >
            {t("overview.openPage")}
            <ArrowUpRight aria-hidden />
          </a>
        </Button>
      </div>
      {isCopied && <p className="text-sm text-primary">{t("overview.copiedHint")}</p>}
    </Card>
  )
}

const STEPS = ["TERM", "ROOM", "EVALUATION_MODE"] as const
type Step = (typeof STEPS)[number]

// The evaluation mode is configured in event settings and still gates sharing the application link.
function MissingSteps({ event }: { event: OrganizerEvent }) {
  const { t } = useTranslation("events")
  // `missing` names ROOM only for a term without a room, so without a term the rooms are not done yet.
  const isStepDone = (step: Step) => {
    if (step === "EVALUATION_MODE") return !event.evaluationModePending
    return !event.missing.includes(step) && (step !== "ROOM" || event.termCount > 0)
  }
  const current = STEPS.find((step) => !isStepDone(step))
  const done = STEPS.filter(isStepDone).length
  const steps = {
    TERM: {
      title: t("overview.setup.termStep"),
      hint: t("overview.setup.termNow"),
      action: isStepDone("TERM") ? t("publicPage.editTerms") : t("overview.setup.addTerm"),
      to: ROUTES.organizer.eventTerms,
    },
    ROOM: {
      title: t("overview.setup.roomStep"),
      hint: t("overview.setup.roomNow"),
      action: t("overview.setup.setCapacity"),
      to: ROUTES.organizer.eventRooms,
    },
    EVALUATION_MODE: {
      title: t("overview.setup.settingsStep"),
      hint: t("overview.setup.settingsNow"),
      action: t("overview.setup.openSettings"),
      to: ROUTES.organizer.eventSettings,
    },
  } as const satisfies Record<Step, unknown>

  return (
    <TaskCard className={`${CARD_GRID_WIDE} gap-4 p-4 pt-5 md:p-6 md:pt-8`}>
      <div className="flex items-center gap-3">
        <h2 className="flex-1 text-xl font-bold tracking-tight">{t("overview.setup.title")}</h2>
        <span className="text-sm font-medium text-muted-foreground">
          {t("overview.setup.progress", { done, total: STEPS.length })}
        </span>
      </div>
      <ol
        aria-label={t("overview.setup.steps")}
        className="flex flex-col gap-1"
      >
        {STEPS.map((step, index) => {
          const isDone = isStepDone(step)
          const isCurrent = step === current
          // Completed steps stay editable while the section tabs are locked.
          const hasAction = isCurrent || isDone || step === "EVALUATION_MODE"
          const { title, hint, action, to } = steps[step]
          return (
            <li
              key={step}
              aria-current={isCurrent ? "step" : undefined}
              className={cn(
                "relative flex gap-3 rounded-control px-4 py-3",
                isCurrent ? "items-start bg-nav-active" : "items-center",
                // With its button at the right (desktop) the current step centres like the others.
                isCurrent && "md:items-center",
              )}
            >
              {isCurrent ? (
                <span
                  aria-hidden="true"
                  data-slot="step-indicator"
                  className="absolute top-3 left-0 h-6 w-1 rounded-r-xs bg-nav-indicator"
                />
              ) : null}
              {isDone ? (
                <span className="flex size-6 shrink-0 items-center justify-center">
                  <CircleCheck
                    aria-hidden
                    className="size-5 text-muted-foreground"
                  />
                </span>
              ) : (
                <span
                  aria-hidden="true"
                  className={cn(
                    "flex size-6 shrink-0 items-center justify-center rounded-full border-[1.5px] text-xs font-medium",
                    isCurrent ? "border-foreground" : "border-border text-muted-foreground",
                  )}
                >
                  {index + 1}
                </span>
              )}
              <div className="flex min-w-0 flex-1 flex-col gap-3 md:flex-row md:items-center md:gap-4">
                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <h3
                    className={cn(
                      isCurrent ? "font-semibold" : "font-normal",
                      !isCurrent && !isDone && "text-muted-foreground",
                    )}
                  >
                    {title}
                  </h3>
                  {isCurrent ? <p className="text-sm text-muted-foreground">{hint}</p> : null}
                </div>
                {hasAction ? (
                  <Button
                    asChild
                    variant={isCurrent ? "default" : "outline"}
                    size="lg"
                    className="w-full md:w-auto"
                  >
                    <Link
                      to={to}
                      params={{ eventId: event.id }}
                    >
                      {action}
                    </Link>
                  </Button>
                ) : null}
              </div>
              {isDone ? (
                <span className="text-sm text-muted-foreground">{t("overview.setup.done")}</span>
              ) : null}
            </li>
          )
        })}
      </ol>
    </TaskCard>
  )
}
