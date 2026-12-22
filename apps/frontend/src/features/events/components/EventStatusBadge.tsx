import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"

import type { OrganizerEvent } from "@/features/events/api/events"

/** Whether the event's application is open, in the event header and the contextual sidebar. */
// Figma (Design system v2): #916 / Přehled · přihlašování uzavřeno · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28040-17742 (mobile 28040-18321)
// Figma: Přehled · pozastaveno · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28331-233089 (mobile 28331-233188)
export function EventStatusBadge({
  event,
}: {
  event: Pick<
    OrganizerEvent,
    "applicationsOpen" | "allTermsStarted" | "registrationLaunchedAt" | "registrationPaused"
  >
}) {
  const { t } = useTranslation("events")

  if (event.registrationLaunchedAt && event.allTermsStarted) {
    return <Badge variant="neutral">{t("list.statusRegistrationClosed")}</Badge>
  }
  if (event.registrationPaused) {
    return <Badge variant="warning">{t("registrationPause.badge")}</Badge>
  }
  return (
    <Badge variant={event.applicationsOpen ? "success" : "warning"}>
      {event.applicationsOpen ? t("header.applicationsOpen") : t("list.statusClosed")}
    </Badge>
  )
}
