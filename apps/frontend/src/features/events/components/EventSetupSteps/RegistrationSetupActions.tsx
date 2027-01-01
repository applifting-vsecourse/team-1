import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Button } from "@/components/ui/button"

import { RegistrationLaunchDialog } from "@/features/events/components/RegistrationLaunchDialog"
import { REGISTRATION_SCHEDULE_ANCHOR } from "@/features/events/lib/registration-launch"

export function RegistrationSetupActions({
  eventId,
  isCurrent,
}: {
  eventId: string
  isCurrent: boolean
}) {
  const { t } = useTranslation("events")
  return (
    <div
      className={isCurrent ? "flex flex-col-reverse gap-2 sm:flex-row sm:justify-end" : "shrink-0"}
    >
      {isCurrent && <RegistrationLaunchDialog eventId={eventId} />}
      <Button
        asChild
        size="lg"
        variant={isCurrent ? "default" : "outline"}
      >
        <Link
          to={ROUTES.organizer.eventSettings}
          params={{ eventId }}
          hash={REGISTRATION_SCHEDULE_ANCHOR}
        >
          {t(isCurrent ? "registration.schedule" : "registration.scheduleShort")}
        </Link>
      </Button>
    </div>
  )
}
