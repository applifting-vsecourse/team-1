import { createFileRoute, useLocation } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { Seo } from "@/components/atoms/Seo"

import { REGISTRATION_SCHEDULE_ANCHOR } from "@/features/events/lib/registration-launch"

import { EventSettings } from "./-EventSettings"

export const Route = createFileRoute("/organizer/_app/events/$eventId/settings")({
  component: EventSettingsPage,
})

function EventSettingsPage() {
  const { eventId } = Route.useParams()
  const hash = useLocation({
    select: (location) => location.hash,
  })
  const { t } = useTranslation("events")

  return (
    <>
      <Seo title={t("settings.title")} />
      <EventSettings
        eventId={eventId}
        shouldOpenRegistrationEditor={hash === REGISTRATION_SCHEDULE_ANCHOR}
        shouldShowApplications={hash === "applications"}
      />
    </>
  )
}
