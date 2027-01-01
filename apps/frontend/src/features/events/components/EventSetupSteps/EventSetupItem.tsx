import { Link } from "@tanstack/react-router"
import type { TFunction } from "i18next"
import { Plus } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

import type { OrganizerEvent } from "@/features/events/api/events"
import type { SetupStep } from "@/features/events/components/EventSetupSteps/lib/event-setup-steps"
import { registrationDate, registrationDateTime } from "@/features/events/lib/registration-launch"

import { EventSetupModeNote } from "./EventSetupModeNote"
import { EventSetupStep } from "./EventSetupStep"
import { RegistrationSetupActions } from "./RegistrationSetupActions"

function launchLabel(event: OrganizerEvent, t: TFunction<"events">) {
  const launched = event.registrationLaunchedAt
  const scheduled = event.scheduledRegistrationAt
  if (launched) {
    return event.registrationLaunchBackfilled
      ? t("registration.launched")
      : t("registration.launchedOn", { date: registrationDate(launched) })
  }
  return (
    scheduled &&
    (event.registrationOverdue ? t("registration.scheduled") : registrationDateTime(scheduled))
  )
}

export function EventSetupItem({
  step,
  number,
  event,
}: {
  step: SetupStep
  number: number
  event: OrganizerEvent
}) {
  const { t } = useTranslation("events")
  const { id, isCurrent, isDone, link } = step
  return (
    <EventSetupStep
      number={number}
      isCurrent={isCurrent}
      isDone={isDone}
      label={id === "LAUNCH" ? launchLabel(event, t) : t("overview.setup.done")}
    >
      <div
        className={cn(
          "flex min-w-0 flex-1 gap-1",
          isCurrent && "flex-col",
          // A button beside the title would not fit a phone: it goes below.
          !isCurrent && link && "flex-col sm:flex-row sm:items-center",
          !isCurrent && !link && "items-center",
        )}
      >
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h3
            className={cn(
              isCurrent ? "font-semibold" : "font-normal",
              !isCurrent && !isDone && "text-muted-foreground",
            )}
          >
            {t(step.title)}
          </h3>
          {isCurrent ? <p className="text-sm text-muted-foreground">{t(step.hint)}</p> : null}
          {id === "EVALUATION_MODE" && isDone && <EventSetupModeNote event={event} />}
        </div>
        {id === "LAUNCH" && !isDone ? (
          <RegistrationSetupActions
            eventId={event.id}
            isCurrent={isCurrent}
          />
        ) : link ? (
          <Button
            asChild
            variant={isCurrent ? "default" : "outline"}
            size="lg"
            className="w-full self-end sm:w-auto"
          >
            <Link
              hash={id === "EVALUATION_MODE" ? "applications" : undefined}
              to={link.to}
              params={{ eventId: event.id }}
            >
              {/* An unfinished term step offers adding one; a finished one only edits. */}
              {id === "TERM" && !isDone ? <Plus aria-hidden /> : null}
              {t(link.label)}
            </Link>
          </Button>
        ) : null}
      </div>
    </EventSetupStep>
  )
}
