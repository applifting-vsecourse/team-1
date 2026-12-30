import { TriangleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"

import type { OrganizerEvent } from "@/features/events/api/events"
import { ResumeRegistrationButton } from "@/features/events/components/ResumeRegistrationButton"

// Figma: Přehled · pozastaveno · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28331-233089 (mobile 28331-233188)
export function PausedRegistrationBanner({ event }: { event: OrganizerEvent }) {
  const { t } = useTranslation("events")

  return (
    <Alert
      variant="warning"
      role="status"
      className="flex flex-col gap-3 border-status-warning/30 sm:flex-row sm:items-center sm:gap-4"
    >
      <div className="flex min-w-0 flex-1 items-start gap-3">
        <TriangleAlert
          aria-hidden
          className="size-5 shrink-0 text-status-warning"
        />
        <div className="flex min-w-0 flex-col gap-1 wrap-anywhere">
          <AlertTitle className="font-semibold">{t("registrationPause.overviewTitle")}</AlertTitle>
          <AlertDescription className="text-foreground">
            <div>{t("registrationPause.body")}</div>
            {event.registrationPauseNote && (
              <div className="whitespace-pre-wrap text-muted-foreground">
                {t("registrationPause.overviewNote", { note: event.registrationPauseNote })}
              </div>
            )}
          </AlertDescription>
        </div>
      </div>
      <ResumeRegistrationButton
        eventId={event.id}
        className="w-full sm:w-55"
      />
    </Alert>
  )
}
