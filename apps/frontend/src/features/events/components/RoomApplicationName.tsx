import { Link, useParams } from "@tanstack/react-router"

import { useApplicationListLink } from "@/lib/application-detail-link"
import { cn } from "@/lib/utils"

export function RoomApplicationName({
  eventId,
  applicationId,
  name,
  className,
}: {
  eventId?: string
  applicationId: string
  name: string
  className?: string
}) {
  const { eventId: routeEventId } = useParams({ strict: false })
  const id = eventId ?? routeEventId
  const detailLink = useApplicationListLink(id ?? "", "rooms")
  if (!id) return <span className={className}>{name}</span>
  return (
    <Link
      {...detailLink(applicationId)}
      className={cn(
        "min-w-0 wrap-anywhere text-link underline underline-offset-2 print:text-black print:no-underline",
        className,
      )}
      onPointerDown={(event) => event.stopPropagation()}
      onKeyDown={(event) => event.stopPropagation()}
    >
      {name}
    </Link>
  )
}
