import { Link } from "@tanstack/react-router"
import { Plus } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { TaskCard } from "@/components/molecules/TaskCard"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

import type { OrganizerEvent } from "@/features/events/api/events"
import { registrationDate, registrationDateTime } from "@/features/events/lib/registration-launch"

import { EventSetupModeNote } from "./EventSetupModeNote"
import { EventSetupStep } from "./EventSetupStep"
import { RegistrationSetupActions } from "./RegistrationSetupActions"

const STEPS = ["TERM", "ROOM", "EVALUATION_MODE", "LAUNCH"] as const

// The evaluation mode is configured in event settings and still gates sharing the application link.
export function EventSetupSteps({ event }: { event: OrganizerEvent }) {
  const { t } = useTranslation("events")
  const completed = {
    TERM: !event.missing.includes("TERM") && !event.allTermsStarted,
    // Without a term, the rooms step stays open even though no term is missing rooms.
    ROOM: !event.missing.includes("ROOM") && event.termCount > 0,
    EVALUATION_MODE: !event.evaluationModePending,
    LAUNCH: Boolean(event.registrationLaunchedAt ?? event.scheduledRegistrationAt),
  }
  const current = STEPS.find((step) => !completed[step])
  const launched = event.registrationLaunchedAt
  const scheduled = event.scheduledRegistrationAt
  const launchLabel = launched
    ? event.registrationLaunchBackfilled
      ? t("registration.launched")
      : t("registration.launchedOn", { date: registrationDate(launched) })
    : scheduled &&
      (event.registrationOverdue ? t("registration.scheduled") : registrationDateTime(scheduled))
  const done = STEPS.filter((step) => completed[step]).length
  const steps = {
    TERM: {
      title: t("overview.setup.termStep"),
      hint: t(event.allTermsStarted ? "registration.addUpcomingTerm" : "overview.setup.termNow"),
      action: event.allTermsStarted
        ? t("terms.add")
        : completed.TERM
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
  } as const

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
          const isDone = completed[step]
          const isCurrent = step === current
          // Keep completed terms and rooms editable from the checklist during preparation.
          const canEdit = isDone && (step === "TERM" || step === "ROOM")
          const hasAction = isCurrent || canEdit || (step === "EVALUATION_MODE" && !isDone)
          const isLaunchStep = step === "LAUNCH"
          const isModeChosen = step === "EVALUATION_MODE" && isDone
          const { title, hint, action, to } = steps[step]
          return (
            <EventSetupStep
              key={step}
              number={index + 1}
              isCurrent={isCurrent}
              isDone={isDone}
              label={isLaunchStep ? launchLabel : t("overview.setup.done")}
            >
              <div
                className={cn(
                  "flex min-w-0 flex-1 gap-1",
                  isCurrent && "flex-col",
                  // A button beside the title would not fit a phone: it goes below.
                  !isCurrent && hasAction && "flex-col sm:flex-row sm:items-center",
                  !isCurrent && !hasAction && "items-center",
                )}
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
                  {isModeChosen && <EventSetupModeNote event={event} />}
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
                      hash={step === "EVALUATION_MODE" ? "applications" : undefined}
                      to={to}
                      params={{ eventId: event.id }}
                    >
                      {/* An unfinished term step offers adding one; a finished one only edits. */}
                      {step === "TERM" && !completed.TERM ? <Plus aria-hidden /> : null}
                      {action}
                    </Link>
                  </Button>
                ) : null}
              </div>
            </EventSetupStep>
          )
        })}
      </ol>
    </TaskCard>
  )
}
