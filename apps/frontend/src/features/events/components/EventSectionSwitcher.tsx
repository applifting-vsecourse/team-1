import { useEffect, useState } from "react"
import { ChevronDown, X } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"

import { EventSectionLinks } from "@/features/events/components/EventSectionLinks"
import { useCurrentEventSection } from "@/features/events/lib/event-sections"

// Figma (Design system v2): F5 / Navigation / Spodní panel sekcí · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27892-4897
export function EventSectionSwitcher({ eventId }: { eventId: string }) {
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
      <Sheet
        open={isOpen}
        onOpenChange={setIsOpen}
      >
        <SheetTrigger asChild>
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
        </SheetTrigger>
        <SheetContent
          side="bottom"
          showCloseButton={false}
          aria-describedby={undefined}
          className="mx-auto max-h-[85dvh] max-w-lg gap-0 overflow-hidden rounded-t-xl sm:border-x lg:hidden"
        >
          <SheetHeader className="shrink-0 flex-row items-center justify-between gap-3 border-b border-border bg-card px-4 py-2">
            <SheetTitle className="text-lg">{t("nav.eventSectionsTitle")}</SheetTitle>
            <SheetClose asChild>
              <Button
                variant="ghost"
                size="icon-lg"
                aria-label={t("nav.closeEventSections")}
              >
                <X
                  aria-hidden
                  className="size-5"
                />
              </Button>
            </SheetClose>
          </SheetHeader>
          <div className="min-h-0 overflow-y-auto overscroll-contain px-3 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <EventSectionLinks
              eventId={eventId}
              size="touch"
              onNavigate={() => setIsOpen(false)}
            />
          </div>
        </SheetContent>
      </Sheet>
    </nav>
  )
}
