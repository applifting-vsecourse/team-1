import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Badge } from "@/components/ui/badge"

import { EventCard } from "@/features/catalog/components/EventCard"
import type { OrganizationEvents } from "@/features/catalog/lib/catalog"

type OrganizationSectionProps = {
  /** The organization with its events on the shown page. */
  organization: OrganizationEvents
  /** How many events it has on all pages. */
  eventCount: number
  /** When the page is already titled by the organization. */
  isHeadingHidden: boolean
}

export function OrganizationSection({
  organization,
  eventCount,
  isHeadingHidden,
}: OrganizationSectionProps) {
  const { t } = useTranslation("catalog")

  return (
    <section className="flex flex-col gap-3">
      {isHeadingHidden ? null : (
        <div className="flex items-center gap-2">
          <h2 className="text-lg/6.5 font-semibold tracking-tight">
            <Link
              to={ROUTES.catalog}
              search={{ organization: organization.id }}
              className="hover:underline"
            >
              {organization.name}
            </Link>
          </h2>
          <Badge className="bg-wash tabular-nums">
            {t("list.eventCount", { count: eventCount })}
          </Badge>
        </div>
      )}
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,20rem),1fr))] gap-4 md:gap-6">
        {organization.events.map((event) => (
          <li key={event.publicToken}>
            <EventCard event={event} />
          </li>
        ))}
      </ul>
    </section>
  )
}
