import { useEffect, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { ChevronDown } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { BackLink } from "@/components/atoms/BackLink"
import { BrandDivider } from "@/components/atoms/BrandDivider"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog"

import { eventQueryOptions } from "@/features/events/api/events"
import { EventSectionLinks } from "@/features/events/components/EventSectionLinks"
import { EventStatusBadge } from "@/features/events/components/EventStatusBadge"
import { useCurrentEventSection } from "@/features/events/lib/event-sections"
import { termsSummary } from "@/features/events/lib/terms-summary"

/**
 * Head of every event page, the same on all sections: the event name with whether the application is
 * open, „organization · dates“ and the orange BrandDivider (no band, no
 * illustration). From `lg` the sections are in the contextual sidebar (EventSidebarNav); below it one
 * button with the current section sticks under the 56 px header and opens a dialog with all of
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

/** Below `lg`: the current section, and a dialog with every section in its group. */
function EventSectionSwitcher({ eventId }: { eventId: string }) {
  const { t } = useTranslation()
  const [isOpen, setIsOpen] = useState(false)
  useEffect(() => {
    const desktop = window.matchMedia?.("(min-width: 64rem)")
    const closeOnDesktop = (event: MediaQueryListEvent) => {
      if (event.matches) setIsOpen(false)
    }
    desktop?.addEventListener("change", closeOnDesktop)
    return () => desktop?.removeEventListener("change", closeOnDesktop)
  }, [])
  const current = useCurrentEventSection(eventId)
  const CurrentIcon = current.icon

  return (
    <nav
      aria-label={t("nav.eventSections")}
      // Its 8 px padding (room under the header when stuck) is taken out of the page's 16 px gaps.
      className="sticky top-14 z-20 -mx-4 -my-2 bg-background px-4 py-2 md:-mx-8 md:px-8 lg:hidden"
    >
      <Dialog
        open={isOpen}
        onOpenChange={setIsOpen}
      >
        <DialogTrigger asChild>
          <Button
            variant="outline"
            size="lg"
            className="w-full justify-start gap-3 px-4 font-semibold data-[state=open]:bg-wash"
          >
            <CurrentIcon
              aria-hidden
              className="size-5"
            />
            {t(`eventTabs.${current.key}`)}
            <ChevronDown
              aria-hidden
              className="ml-auto size-5"
            />
          </Button>
        </DialogTrigger>
        <DialogContent
          aria-describedby={undefined}
          className="gap-4 lg:hidden"
        >
          <DialogTitle className="min-h-control content-center">
            {t("nav.eventSectionsTitle")}
          </DialogTitle>
          <EventSectionLinks
            eventId={eventId}
            size="touch"
            onNavigate={() => setIsOpen(false)}
          />
        </DialogContent>
      </Dialog>
    </nav>
  )
}
