import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { BackLink } from "@/components/atoms/BackLink"
import { BrandDivider } from "@/components/atoms/BrandDivider"

import { eventQueryOptions } from "@/features/events/api/events"
import { EventSectionSwitcher } from "@/features/events/components/EventSectionSwitcher"
import { EventStatusBadge } from "@/features/events/components/EventStatusBadge"
import { termsSummary } from "@/features/events/lib/terms-summary"

/**
 * Head of every event page, the same on all sections: the event name with whether the application is
 * open, „organization · dates“ and the orange BrandDivider (no band, no
 * illustration). From `lg` the sections are in the contextual sidebar (EventSidebarNav); below it one
 * button with the current section sticks under the 56 px header and opens a bottom sheet with all of
 * them, so any section is two taps away. The way back to all events is the sidebar's first item
 * from `lg`; below it the quiet back link above the name. A sub-page shows its own „← Zpět na …“
 * instead, so a screen never has two ways back stacked.
 */
// Figma (Design system v2): F5 / Přehled akce · záhlaví · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=15398-536 (mobile 15398-598)
export function EventHeader({ eventId }: { eventId: string }) {
  const { t } = useTranslation("events")
  const { data: event } = useQuery(eventQueryOptions(eventId))

  return (
    <>
      <header className="flex min-w-0 flex-col gap-3">
        {/* One way back per screen: a sub-page's own „← Zpět na …“ hides this one (event layout). */}
        <BackLink
          to={ROUTES.organizer.events}
          data-slot="event-back-link"
          className="group-has-[[data-slot=back-link]]/event:hidden lg:hidden"
        >
          {t("header.allEvents")}
        </BackLink>
        <div className="flex items-start">
          {event ? (
            <div className="flex min-w-0 flex-col gap-2 wrap-anywhere md:gap-1">
              <div className="flex flex-col items-start gap-2 md:flex-row md:flex-wrap md:items-center md:gap-x-3">
                <h1 className="min-w-0 text-2xl font-bold tracking-tight md:text-3xl/10">
                  {event.name}
                </h1>
                <EventStatusBadge event={event} />
              </div>
              <p className="text-sm text-muted-foreground">
                {event.organizationName} · {termsSummary(event, t)}
              </p>
            </div>
          ) : (
            // Keeps the section switcher from jumping while the event loads.
            <div className="h-18" />
          )}
        </div>
        <BrandDivider />
      </header>
      <EventSectionSwitcher eventId={eventId} />
    </>
  )
}
