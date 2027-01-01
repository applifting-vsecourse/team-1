import { useTranslation } from "react-i18next"

import { BrandDivider } from "@/components/atoms/BrandDivider"
import { RegistrationNotice } from "@/components/molecules/RegistrationNotice"

import type { PublicEvent } from "@/features/application-form/api/publicEvent"
import { EventSummary } from "@/features/application-form/components/EventSummary"

// Figma: Přihláška před spuštěním · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28422-65704 / https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28422-66132
export function ScheduledApplication({ event }: { event: PublicEvent }) {
  const { t } = useTranslation("applicationForm")
  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-3">
        <h1 className="text-2xl font-bold tracking-tight wrap-anywhere md:text-3xl/10">
          {t("form.heading", { event: event.name })}
        </h1>
        <BrandDivider />
      </header>
      <RegistrationNotice event={event} />
      <EventSummary event={event} />
    </div>
  )
}
