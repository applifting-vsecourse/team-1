import { useTranslation } from "react-i18next"

import type { OrganizerEvent } from "@/features/events/api/events"
import { ResumeRegistrationButton } from "@/features/events/components/ResumeRegistrationButton"
import { registrationDateTime } from "@/features/events/lib/registration-launch"

// Figma: Nastavení · pozastaveno · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28331-240588 (mobile 28331-240797)
export function PausedRegistrationDetails({ event }: { event: OrganizerEvent }) {
  const { t } = useTranslation("events")
  const dateTime = event.registrationPausedAt && registrationDateTime(event.registrationPausedAt)

  return (
    <>
      {dateTime && (
        <div className="flex flex-col gap-1">
          <p className="text-sm text-muted-foreground">{t("registrationPause.pausedAt")}</p>
          <p className="font-semibold">
            {event.registrationPausedByName
              ? t("registrationPause.pausedBy", { dateTime, name: event.registrationPausedByName })
              : dateTime}
          </p>
        </div>
      )}
      {event.registrationPauseNote && (
        <div className="flex flex-col gap-1 text-sm">
          <p className="text-muted-foreground">{t("registrationPause.privateNote")}</p>
          <p className="wrap-anywhere whitespace-pre-wrap">{event.registrationPauseNote}</p>
        </div>
      )}
      <p className="text-sm text-muted-foreground">{t("registrationPause.body")}</p>
      <ResumeRegistrationButton
        eventId={event.id}
        className="self-start max-sm:w-full"
      />
    </>
  )
}
