import type { ReactNode } from "react"
import { Link } from "@tanstack/react-router"
import { ChevronRight, type LucideIcon } from "lucide-react"

import { ROUTES } from "@/app/routes"
import { Card } from "@/components/ui/card"

import type { ApplicationsSearch } from "@/features/event-overview/lib/applications-search"

/** The whole card links to the page matching its count. */
export function AttentionCard({
  icon: Icon,
  eventId,
  title,
  search,
  to = ROUTES.organizer.eventApplications,
  children,
}: {
  eventId: string
  icon?: LucideIcon
  title: string
  to?:
    | typeof ROUTES.organizer.eventApplications
    | typeof ROUTES.organizer.eventEmailDeliveryIssues
    | typeof ROUTES.organizer.eventTransport
  search?: ApplicationsSearch
  children?: ReactNode
}) {
  return (
    <Link
      to={to}
      params={{ eventId }}
      search={search}
      className="group block lift rounded-lg outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid"
    >
      <Card className="h-full gap-2 rounded-lg p-3 md:p-4">
        <div className="flex items-center gap-2">
          {Icon && (
            <Icon
              aria-hidden
              className="size-6 shrink-0 text-primary dark:text-link"
            />
          )}
          <h3 className="min-w-0 flex-1 font-bold break-words">{title}</h3>
          <ChevronRight
            aria-hidden
            className="size-5 shrink-0 text-muted-foreground"
          />
        </div>
        {children && <p className="text-sm text-muted-foreground">{children}</p>}
      </Card>
    </Link>
  )
}
