import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"

import type { AbsentParticipant } from "@/features/transport/api/transport"
import { absenceLabel } from "@/features/transport/lib/absence"

// Figma (Design system v2): #1205 Detail rozbalený · Účastníci a Nepojedou · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28377-123574 (360 px: 28377-126729)
export function TransportAbsentList({
  eventId,
  absent,
}: {
  eventId: string
  absent: AbsentParticipant[]
}) {
  const { t } = useTranslation("transport")
  return (
    <div className="rounded-md border-t bg-wash px-3 pt-3 pb-1">
      <h3 className="text-sm font-medium text-muted-foreground">
        {t("absent.title", { count: absent.length })}
      </h3>
      <ul>
        {absent.map((person) => (
          <li
            key={person.applicationId}
            className="flex flex-col items-start justify-center border-b pt-1.5 pb-2.5 last:border-b-0 lg:min-h-10 lg:flex-row lg:items-center lg:justify-between lg:gap-4 lg:py-0"
          >
            <Link
              to={ROUTES.organizer.application}
              params={{ eventId, applicationId: person.applicationId }}
              className="max-w-full rounded-sm p-1 wrap-anywhere text-link underline focus-visible:outline-2 focus-visible:outline-ring"
            >
              {person.name}
            </Link>
            <span className="text-sm text-muted-foreground lg:text-right">
              {absenceLabel(t, person)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
