import { useId } from "react"
import { useQuery } from "@tanstack/react-query"
import { useMatchRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { SidebarLink } from "@/components/atoms/SidebarLink"
import { useEventModules } from "@/lib/event-modules"
import { cn } from "@/lib/utils"

import { eventQueryOptions } from "@/features/events/api/events"
import { LockedEventSection } from "@/features/events/components/LockedEventSection"
import { NewEventSectionMark } from "@/features/events/components/NewEventSectionMark"
import { EVENT_SECTION_GROUPS, eventSectionGroups } from "@/features/events/lib/event-sections"
import { isEventSetupIncomplete } from "@/features/events/lib/event-setup"

/**
 * The event's sections in their groups, a hairline between the groups and no group headings. The
 * current one is the nav A marker of the sidebar item (grey surface, Semi Bold, the orange bar).
 * `compact` is the contextual sidebar, `touch` the two-column bottom sheet.
 */
// Figma (Design system v2): F5 / Navigation / Sidebar organizátora · Kontext=Akce · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27890-4721
// Figma (Design system v2): F5 / Navigation / Spodní panel sekcí · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27892-4897
// Figma (Design system v2): Položka menu · stavy značky Nové / Desktop · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28384-160087
// Figma (Design system v2): Nástěnka · po prvním otevření · sekce akce otevřené / Mobil · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28384-119746
export function EventSectionLinks({
  eventId,
  size,
  onNavigate,
}: {
  eventId: string
  size: "compact" | "touch"
  onNavigate?: () => void
}) {
  const { t } = useTranslation()
  const markerIdPrefix = useId()
  const modules = useEventModules(eventId)
  const matchRoute = useMatchRoute()
  const { data: event } = useQuery(eventQueryOptions(eventId))
  const isLocked = event ? isEventSetupIncomplete(event) : true
  const isEmailDeliveryIssues = matchRoute({
    to: ROUTES.organizer.eventEmailDeliveryIssues,
    params: { eventId },
  })

  const groups =
    event?.billingStatus === "BILLED" || event?.billingStatus === "PAID"
      ? eventSectionGroups(modules)
      : EVENT_SECTION_GROUPS
  return (
    <div className="flex flex-col gap-2">
      {groups.map((group) => (
        <ul
          key={group[0]!.key}
          className={cn(
            "border-t border-sidebar-border pt-2",
            size === "touch"
              ? "grid grid-cols-2 gap-1 first:border-t-0 first:pt-0"
              : "flex flex-col gap-0.5",
          )}
        >
          {group.map(({ key, to, icon, isExact, module }) => {
            const offer = module && !modules[module] ? module : undefined
            const isDisabled = (isLocked && key !== "overview") || Boolean(offer)
            const isNew = event?.newSections?.some((section) => section === key)
            const markerId = isNew ? `${markerIdPrefix}-${key}` : undefined
            const newSectionMark = markerId ? (
              <NewEventSectionMark
                id={markerId}
                label={t("nav.newSection")}
              />
            ) : undefined
            return (
              <li
                key={key}
                className={size === "touch" ? "last:odd:col-span-2" : undefined}
              >
                {isDisabled && event ? (
                  <LockedEventSection
                    eventId={eventId}
                    icon={icon}
                    offer={!isLocked && offer ? { event, module: offer } : undefined}
                    label={t(`eventTabs.${key}`)}
                    size={size}
                    onNavigate={onNavigate}
                    aria-describedby={markerId}
                    endAdornment={newSectionMark}
                  />
                ) : (
                  <SidebarLink
                    to={to}
                    params={{ eventId }}
                    disabled={isDisabled}
                    icon={icon}
                    size={size}
                    aria-describedby={markerId}
                    endAdornment={newSectionMark}
                    activeOptions={isExact ? { exact: true } : undefined}
                    inactiveProps={
                      key === "overview" && isEmailDeliveryIssues
                        ? { "data-status": "active", "aria-current": "location" }
                        : undefined
                    }
                    onClick={isDisabled ? undefined : onNavigate}
                  >
                    {t(`eventTabs.${key}`)}
                  </SidebarLink>
                )}
              </li>
            )
          })}
        </ul>
      ))}
    </div>
  )
}
