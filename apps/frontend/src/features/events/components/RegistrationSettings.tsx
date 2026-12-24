import { useState } from "react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { translatedErrorMessage } from "@/lib/api-client"
import { cn } from "@/lib/utils"

import type { OrganizerEvent } from "@/features/events/api/events"
import { PausedRegistrationDetails } from "@/features/events/components/PausedRegistrationDetails"
import { RegistrationPauseDialog } from "@/features/events/components/RegistrationPauseDialog"
import { RegistrationScheduleForm } from "@/features/events/components/RegistrationScheduleForm/RegistrationScheduleForm"
import { useRegistrationLaunch } from "@/features/events/hooks/useRegistrationLaunch"
import {
  REGISTRATION_SCHEDULE_ANCHOR,
  registrationDateTime,
} from "@/features/events/lib/registration-launch"

// Figma: Volba spuštění 28039-15400 / 28039-15877, Čas v minulosti 28047-17916 / 28047-18347,
// Naplánované spuštění 28039-16074 / 28039-16540, Úprava času 28039-16726 / 28039-17203,
// Přihlášky spuštěné 28039-17400 / 28039-17862, Nastavení · čas uplynul 28129-27906 / 28129-28337,
// Nastavení · požadavky nesplněné 28133-30925 / 28133-31368.
// https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28039-15400
// Figma: Nastavení · přihlášky spuštěné / pozastaveno / obnoveno · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28331-233008
// Desktop 28331-233008, 28331-240588, 28331-242300 / mobile 28331-233050, 28331-240797, 28331-242354.
export function RegistrationSettings({
  event,
  shouldStartInEditor,
}: {
  event: OrganizerEvent
  shouldStartInEditor: boolean
}) {
  const { t } = useTranslation("events")
  const [isEditing, setEditing] = useState(shouldStartInEditor)
  const mutation = useRegistrationLaunch(event.id)
  const launched = event.registrationLaunchedAt
  const scheduled = event.scheduledRegistrationAt
  const date = launched ?? scheduled

  return (
    <Card
      className={cn("w-full gap-4 p-4", launched ? "max-w-190" : "max-w-3xl")}
      id={REGISTRATION_SCHEDULE_ANCHOR}
    >
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-sm font-semibold">{t("registration.title")}</h2>
        {event.registrationPaused && (
          <Badge
            variant="warning"
            className="ml-auto"
          >
            {t("registrationPause.paused")}
          </Badge>
        )}
        {scheduled && !isEditing && <Badge variant="accent">{t("registration.scheduled")}</Badge>}
      </div>
      {event.registrationPaused ? (
        <PausedRegistrationDetails event={event} />
      ) : !launched && (!scheduled || isEditing) ? (
        <RegistrationScheduleForm
          event={event}
          finishEditing={() => setEditing(false)}
        />
      ) : (
        date && (
          <>
            <div className="flex flex-col gap-1">
              <p className="text-sm text-muted-foreground">
                {t(launched ? "registration.launched" : "registration.willLaunch")}
              </p>
              {!event.registrationLaunchBackfilled && (
                <p className="font-semibold">
                  {event.registrationOverdue
                    ? t("registration.whenReady")
                    : t("registration.pragueDateTime", { dateTime: registrationDateTime(date) })}
                </p>
              )}
            </div>
            {launched && <RegistrationPauseDialog eventId={event.id} />}
            {scheduled && (
              <>
                <p className="text-sm text-muted-foreground">
                  {event.registrationOverdue
                    ? t("registration.timePassed", { dateTime: registrationDateTime(scheduled) })
                    : t("registration.linkAtLaunch")}
                </p>
                {mutation.error && (
                  <Alert variant="destructive">
                    <p className="col-start-2">
                      {translatedErrorMessage(mutation.error) ?? t("registration.saveFailed")}
                    </p>
                  </Alert>
                )}
                <div className="flex flex-col gap-3 sm:flex-row sm:justify-end">
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    disabled={mutation.isPending}
                    onClick={() => {
                      mutation.reset()
                      setEditing(true)
                    }}
                  >
                    {t("registration.editTime")}
                  </Button>
                  <PendingButton
                    variant="outline"
                    size="lg"
                    isPending={mutation.isPending}
                    onClick={() => mutation.mutate({ scheduledFor: null })}
                  >
                    {t("registration.cancelSchedule")}
                  </PendingButton>
                </div>
              </>
            )}
          </>
        )
      )}
    </Card>
  )
}
