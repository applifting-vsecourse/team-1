import { CalendarClock, CalendarX } from "lucide-react"
import { useTranslation } from "react-i18next"

import { SettingsCard } from "@/components/molecules/SettingsCard"
import type { PublicRegistration } from "@/lib/public-registration"
import { registrationDateTime } from "@/lib/registration-time"

// Figma: Před spuštěním · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28422-65704 / https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28422-66132
// Figma: Změna času · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28441-64904 / https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28441-64987
// Figma: Zrušený plán · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28441-65034 / https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28441-65117
export function RegistrationNotice({ event }: { event: PublicRegistration }) {
  const { t } = useTranslation("applicationForm")
  const scheduled = event.scheduledRegistrationAt
  const state = !scheduled ? "cancelled" : event.registrationScheduleChanged ? "moved" : "scheduled"
  return (
    <SettingsCard
      icon={scheduled ? CalendarClock : CalendarX}
      title={t(`launch.${state}.title`, { dateTime: scheduled && registrationDateTime(scheduled) })}
      description={t(`launch.${state}.description`)}
    />
  )
}
