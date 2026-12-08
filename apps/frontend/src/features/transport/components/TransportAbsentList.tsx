import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"

import type { AbsentParticipant } from "@/features/transport/api/transport"
import { absenceLabel } from "@/features/transport/lib/absence"

// Figma (Design system v2): Spoje · kapacita a „v autobusu nebudou“ · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28020-36101 (360 px: 28020-37055)
export function TransportAbsentList({
  eventId,
  transportName,
  absent,
}: {
  eventId: string
  transportName: string
  absent: AbsentParticipant[]
}) {
  const { t } = useTranslation("transport")
  return (
    <Accordion
      type="single"
      collapsible
    >
      <AccordionItem value="absent">
        <div className="pt-2">
          <AccordionTrigger className="min-h-control flex-none items-center gap-2 px-2 py-0 text-base font-normal text-link hover:bg-action-subtle hover:no-underline [&>svg]:size-5">
            <span>
              <span className="underline">{t("absent.title", { count: absent.length })}</span>
              <span className="sr-only"> · {transportName}</span>
            </span>
          </AccordionTrigger>
        </div>
        <AccordionContent className="px-3 pb-0 lg:px-4">
          <ul>
            {absent.map((person) => (
              <li
                key={person.applicationId}
                className="flex min-h-12 flex-col items-start justify-center border-b pt-1.5 pb-2.5 last:border-b-0 lg:flex-row lg:items-center lg:justify-between lg:gap-4 lg:py-0"
              >
                <Link
                  to={ROUTES.organizer.application}
                  params={{ eventId, applicationId: person.applicationId }}
                  className="max-w-full rounded-sm p-1 wrap-anywhere text-link underline focus-visible:outline-2 focus-visible:outline-ring"
                >
                  {person.name}
                </Link>
                <span className="text-sm font-medium lg:text-right">{absenceLabel(t, person)}</span>
              </li>
            ))}
          </ul>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  )
}
