import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"

import type { OrganizerEvent } from "@/features/events/api/events"

/** The chosen evaluation mode, with a link to change it until the first application locks it. */
export function EventSetupModeNote({ event }: { event: OrganizerEvent }) {
  const { t } = useTranslation("events")
  return (
    <p className="text-sm text-muted-foreground">
      {t(
        event.evaluationMode === "AUTOMATIC" ? "evaluationMode.automatic" : "evaluationMode.manual",
      )}{" "}
      ·{" "}
      {event.evaluationModeLocked ? (
        t("evaluationMode.locked")
      ) : (
        <Link
          className="text-link hover:underline"
          to={ROUTES.organizer.eventSettings}
          hash="applications"
          params={{ eventId: event.id }}
        >
          {t("registration.changeMode")}
        </Link>
      )}
    </p>
  )
}
