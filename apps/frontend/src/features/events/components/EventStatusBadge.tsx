import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"

import {
  getRegistrationStatus,
  type RegistrationStatusFields,
} from "@/features/events/lib/registration-status"

/** Registration status in the event list, header and contextual sidebar. */
// Figma (Design system v2): #916 / Přehled · přihlašování uzavřeno · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28040-17742 (mobile 28040-18321)
// Figma: Přehled · pozastaveno · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28331-233089 (mobile 28331-233188)
export function EventStatusBadge({
  event,
  openLabel,
}: {
  event: RegistrationStatusFields
  openLabel?: string
}) {
  const { t } = useTranslation("events")
  const status = getRegistrationStatus(event)

  if (status === "closed") {
    return <Badge variant="neutral">{t("list.statusRegistrationClosed")}</Badge>
  }
  if (status === "paused") {
    return <Badge variant="warning">{t("registrationPause.badge")}</Badge>
  }
  if (status === "open") {
    return <Badge variant="success">{openLabel ?? t("header.applicationsOpen")}</Badge>
  }
  return <Badge variant="warning">{t("list.statusClosed")}</Badge>
}
