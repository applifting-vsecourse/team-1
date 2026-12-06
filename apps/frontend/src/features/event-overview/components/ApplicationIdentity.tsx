import { useTranslation } from "react-i18next"

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { Badge } from "@/components/ui/badge"
import { formatDate, formatDateTime } from "@/lib/date"
import { cn } from "@/lib/utils"

import type { ListedApplication } from "@/features/event-overview/api/applications"

export function ApplicationIdentity({
  application,
  isCard = false,
}: {
  application: ListedApplication
  /** The phone card: chevron next to a 14 px name, the phone as a link, no received line (the card has it). */
  isCard?: boolean
}) {
  const { t } = useTranslation("eventOverview")
  return (
    <Accordion
      type="single"
      collapsible
      className="min-w-0 flex-1"
    >
      <AccordionItem value={application.id}>
        <AccordionTrigger
          className={cn(
            "min-h-control items-center gap-2 py-2 text-base font-semibold",
            isCard && "flex-none justify-start text-sm",
          )}
        >
          <span className="flex min-w-0 flex-wrap items-center gap-2 wrap-anywhere">
            <span>
              {application.firstName} {application.lastName}
            </span>
            {application.individualAccommodation && (
              <Badge
                variant="secondary"
                className="print:hidden"
              >
                {t("applications.individualAccommodation")}
              </Badge>
            )}
          </span>
        </AccordionTrigger>
        <AccordionContent className="cursor-text pb-2 wrap-anywhere whitespace-normal text-muted-foreground">
          <p>
            {formatDate(application.birthDate)} ·{" "}
            {t(application.gender === "FEMALE" ? "applications.female" : "applications.male")}
          </p>
          <p>{application.email}</p>
          {isCard ? (
            application.phone && (
              <a
                href={`tel:${application.phone.replace(/\s/g, "")}`}
                className="flex min-h-control items-center text-link underline"
              >
                {application.phone}
              </a>
            )
          ) : (
            <p>
              {t("applications.submitted")} · {formatDateTime(application.submittedAt)}
            </p>
          )}
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  )
}
