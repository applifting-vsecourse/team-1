import { useId, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { CircleCheck } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { CopyButton } from "@/components/atoms/CopyButton"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { TaskCard } from "@/components/molecules/TaskCard"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

import { eventQueryOptions, type OrganizerEvent } from "@/features/events/api/events"
import { RegistrationOverviewStatus } from "@/features/events/components/RegistrationOverviewStatus"
import { RegistrationSetupActions } from "@/features/events/components/RegistrationSetupActions"
import { applicationLink } from "@/features/events/lib/application-link"
import {
  canLaunchNow,
  registrationDate,
  registrationDateTime,
} from "@/features/events/lib/registration-launch"

// Figma: Přehled · připraveno 28047-19217 / 28047-19963, naplánováno před splněním
// 28122-25513 / 28122-26102, příprava bez naplánovaného času 28129-29501 / 28129-30098,
// přihlášky spuštěné, odkaz 28129-28488 / 28129-29239.
// https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28047-19217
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

  const shouldShowChecklist =
    !event.applicationsOpen &&
    !(event.registrationLaunchedAt && event.allTermsStarted) &&
    !(event.scheduledRegistrationAt && canLaunchNow(event))

  return (
    <div className="flex flex-col gap-6">
      <RegistrationOverviewStatus event={event} />
      {event.applicationsOpen ? (
        <ShareLink
          key={event.id}
          link={applicationLink(event.publicToken)}
        />
      ) : null}
      {shouldShowChecklist ? <MissingSteps event={event} /> : null}
    </div>
  )
}

function ShareLink({ link }: { link: string }) {
  const { t } = useTranslation("events")
  const headingId = useId()
  const [isCopied, setIsCopied] = useState(false)

  return (
    <Card className="gap-3 p-4">
      <h2
        id={headingId}
        className="font-semibold tracking-tight"
      >
        {t("overview.ready.title")}
      </h2>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <Input
          readOnly
          aria-labelledby={headingId}
          value={link.replace(/^https?:\/\//, "")}
          className="min-w-0 flex-1"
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
          </a>
        </Button>
      </div>
      {isCopied && <p className="text-sm text-primary">{t("overview.copiedHint")}</p>}
    </Card>
  )
}

const STEPS = ["TERM", "ROOM", "EVALUATION_MODE", "LAUNCH"] as const
type Step = (typeof STEPS)[number]

// The evaluation mode is configured in event settings and still gates sharing the application link.
function MissingSteps({ event }: { event: OrganizerEvent }) {
  const { t } = useTranslation("events")
  // `missing` names ROOM only for a term without a room, so without a term the rooms are not done yet.
  const isStepDone = (step: Step) => {
    if (step === "LAUNCH")
      {return Boolean(event.registrationLaunchedAt ?? event.scheduledRegistrationAt)}
    if (step === "TERM") return !event.missing.includes("TERM") && !event.allTermsStarted
    if (step === "EVALUATION_MODE") return !event.evaluationModePending
    return !event.missing.includes(step) && (step !== "ROOM" || event.termCount > 0)
  }
  const current = STEPS.find((step) => !isStepDone(step))
  const launched = event.registrationLaunchedAt
  const scheduled = event.scheduledRegistrationAt
  const launchLabel = launched
    ? t("registration.launchedOn", { date: registrationDate(launched) })
    : scheduled &&
      (event.registrationOverdue ? t("registration.scheduled") : registrationDateTime(scheduled))
  const done = STEPS.filter(isStepDone).length
  const steps = {
    TERM: {
      title: t("overview.setup.termStep"),
      hint: t(event.allTermsStarted ? "registration.addUpcomingTerm" : "overview.setup.termNow"),
      action: event.allTermsStarted
        ? t("terms.add")
        : isStepDone("TERM")
          ? t("publicPage.editTerms")
          : t("overview.setup.addTerm"),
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
    LAUNCH: {
      title: t("registration.title"),
      hint: t("registration.setupHint"),
      action: "",
      to: ROUTES.organizer.eventSettings,
    },
  } as const satisfies Record<Step, unknown>

  return (
    <TaskCard className="gap-4 p-4 pt-5 md:p-6 md:pt-8">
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
          const hasAction =
            isCurrent ||
            (step === "EVALUATION_MODE" && !isDone) ||
            (event.evaluationModePending && isDone)
          const isLaunchStep = step === "LAUNCH"
          const isModeChosen = step === "EVALUATION_MODE" && isDone
          const { title, hint, action, to } = steps[step]
          return (
            <li
              key={step}
              aria-current={isCurrent ? "step" : undefined}
              className={cn(
                "relative flex gap-3 rounded-control px-4 py-3",
                isCurrent ? "items-start bg-nav-active" : "items-center",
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
              <div
                className={cn("flex min-w-0 flex-1 gap-1", isCurrent ? "flex-col" : "items-center")}
              >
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
                  {isModeChosen && (
                    <p className="text-sm text-muted-foreground">
                      {t(
                        event.evaluationMode === "AUTOMATIC"
                          ? "evaluationMode.automatic"
                          : "evaluationMode.manual",
                      )}{" "}
                      ·{" "}
                      {event.evaluationModeLocked ? (
                        t("evaluationMode.locked")
                      ) : (
                        <Link
                          className="text-link hover:underline"
                          to={to}
                          params={{ eventId: event.id }}
                        >
                          {t("registration.changeMode")}
                        </Link>
                      )}
                    </p>
                  )}
                </div>
                {isLaunchStep && !isDone ? (
                  <RegistrationSetupActions
                    eventId={event.id}
                    isCurrent={isCurrent}
                  />
                ) : !isLaunchStep && hasAction ? (
                  <Button
                    asChild
                    variant={isCurrent ? "default" : "outline"}
                    size="lg"
                    className="w-full self-end sm:w-auto"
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
                <span className="text-sm text-muted-foreground">
                  {isLaunchStep ? launchLabel : t("overview.setup.done")}
                </span>
              ) : null}
            </li>
          )
        })}
      </ol>
    </TaskCard>
  )
}
