import { createFileRoute, useLocation } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { Seo } from "@/components/atoms/Seo"

import { EventSettings } from "@/features/events/components/EventSettings"
import { REGISTRATION_SCHEDULE_ANCHOR } from "@/features/events/lib/registration-launch"

export const Route = createFileRoute("/organizer/_app/events/$eventId/settings")({
  component: EventSettingsPage,
})

function EventSettingsPage() {
  const { eventId } = Route.useParams()
  const shouldOpenRegistrationEditor = useLocation({
    select: ({ hash }) => hash === REGISTRATION_SCHEDULE_ANCHOR,
  })
  const { t } = useTranslation("events")

  return (
    <>
      <Seo title={t("settings.title")} />
      <EventSettings
        eventId={eventId}
        shouldOpenRegistrationEditor={shouldOpenRegistrationEditor}
      />
    </>
  )
}
