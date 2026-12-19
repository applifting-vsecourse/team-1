import { useQuery } from "@tanstack/react-query"
import { useMatchRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { SidebarLink } from "@/components/atoms/SidebarLink"
import { useEventModules } from "@/lib/event-modules"
import { cn } from "@/lib/utils"

import { eventQueryOptions } from "@/features/events/api/events"
import { LockedEventSection } from "@/features/events/components/LockedEventSection"
import { eventSectionGroups } from "@/features/events/lib/event-sections"
import { isEventSetupIncomplete } from "@/features/events/lib/event-setup"

/**
 * The event's sections in their groups, a hairline between the groups and no group headings. The
 * current one is the nav A marker of the sidebar item (grey surface, Semi Bold, the orange bar).
 * `compact` is the contextual sidebar, `touch` the two-column bottom sheet.
 */
// Figma (Design system v2): F5 / Navigation / Sidebar organizátora · Kontext=Akce · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27890-4721
// Figma (Design system v2): F5 / Navigation / Spodní panel sekcí · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27892-4897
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
  const modules = useEventModules(eventId)
  const matchRoute = useMatchRoute()
  const { data: event } = useQuery(eventQueryOptions(eventId))
  const isLocked = event ? isEventSetupIncomplete(event) : true
  const isEmailDeliveryIssues = matchRoute({
    to: ROUTES.organizer.eventEmailDeliveryIssues,
    params: { eventId },
  })

  return (
    <div className="flex flex-col gap-2">
      {eventSectionGroups(modules).map((group) => (
        <ul
          key={group[0]!.key}
          className={cn(
            "border-t border-sidebar-border pt-2",
            size === "touch"
              ? "grid grid-cols-2 gap-1 first:border-t-0 first:pt-0"
              : "flex flex-col gap-0.5",
          )}
        >
          {group.map(({ key, to, icon, isExact }) => {
            const isDisabled = isLocked && key !== "overview"
            return (
              <li
                key={key}
                className={size === "touch" ? "last:odd:col-span-2" : undefined}
              >
                {isDisabled && event ? (
                  <LockedEventSection
                    eventId={eventId}
                    icon={icon}
                    label={t(`eventTabs.${key}`)}
                    size={size}
                    onNavigate={onNavigate}
                  />
                ) : (
                  <SidebarLink
                    to={to}
                    params={{ eventId }}
                    disabled={isDisabled}
                    icon={icon}
                    size={size}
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
