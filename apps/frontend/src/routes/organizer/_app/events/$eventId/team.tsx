import { createFileRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { Seo } from "@/components/atoms/Seo"

import { TeamPage } from "@/features/team/components/TeamPage"

export const Route = createFileRoute("/organizer/_app/events/$eventId/team")({
  component: TeamRoute,
})

function TeamRoute() {
  const { eventId } = Route.useParams()
  const { t } = useTranslation("team")

  return (
    <>
      <Seo title={t("title")} />
      <TeamPage eventId={eventId} />
    </>
  )
}
