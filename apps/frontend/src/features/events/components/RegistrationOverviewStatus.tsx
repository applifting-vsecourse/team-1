import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { termTitle } from "@/lib/term-label"

import type { OrganizerEvent } from "@/features/events/api/events"
import { PausedRegistrationBanner } from "@/features/events/components/PausedRegistrationBanner"
import {
  canLaunchNow,
  REGISTRATION_SCHEDULE_ANCHOR,
  registrationDateTime,
} from "@/features/events/lib/registration-launch"

// Figma: Přehled · naplánováno 28047-20183 / 28047-20693, čas uplynul, čeká na požadavky
// 28062-143584 / 28062-144085, čas uplynul, všechny termíny začaly 28194-61190 / 28194-61784,
// spuštěno, odkaz nefunguje 28202-31483 / 28202-32141.
// https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28062-143584
export function RegistrationOverviewStatus({ event }: { event: OrganizerEvent }) {
  const { t } = useTranslation("events")
  const scheduled = event.scheduledRegistrationAt
  const launched = event.registrationLaunchedAt
  const isReady = canLaunchNow(event)
  const missing = event.allTermsStarted ? "UPCOMING_TERM" : event.missing[0]
  const [firstTerm, secondTerm] = event.terms.filter(({ roomCount }) => roomCount === 0)
  const reason =
    missing === "ROOM" && firstTerm && !secondTerm
      ? t("registration.termMissingRoom", { term: termTitle(firstTerm) })
      : missing && t(`registration.reason.${missing}`)

  if (launched && event.allTermsStarted) {
    return (
      <Alert role="status">
        <AlertTitle>{t("list.statusRegistrationClosed")}</AlertTitle>
        <AlertDescription>{t("overview.allTermsStarted")}</AlertDescription>
      </Alert>
    )
  }
  if (event.registrationPaused) {
    return <PausedRegistrationBanner event={event} />
  }
  if (launched && !event.applicationsOpen) {
    return (
      <Alert
        variant="warning"
        role="status"
      >
        <AlertTitle>{t("registration.linkUnavailable")}</AlertTitle>
        <AlertDescription className="text-foreground">
          <p>
            {reason} {t("registration.linkWillRecover")}
          </p>
        </AlertDescription>
      </Alert>
    )
  }
  if (scheduled && event.registrationOverdue) {
    return (
      <Alert
        variant="warning"
        role="status"
      >
        <AlertTitle>{t(`registration.waiting.${missing ?? "TERM"}`)}</AlertTitle>
        <AlertDescription className="text-foreground">
          <p>
            {t("registration.timePassed", { dateTime: registrationDateTime(scheduled) })} {reason}
          </p>
        </AlertDescription>
      </Alert>
    )
  }
  if (scheduled && isReady) {
    return (
      <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="font-semibold">
          {t("registration.overviewScheduled", { dateTime: registrationDateTime(scheduled) })}
        </p>
        <Button
          asChild
          size="lg"
          variant="outline"
        >
          <Link
            to={ROUTES.organizer.eventSettings}
            params={{ eventId: event.id }}
            hash={REGISTRATION_SCHEDULE_ANCHOR}
          >
            {t("registration.editTime")}
          </Link>
        </Button>
      </Card>
    )
  }
  return null
}
