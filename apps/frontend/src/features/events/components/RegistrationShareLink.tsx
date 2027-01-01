import { useId } from "react"
import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { CopyButton } from "@/components/atoms/CopyButton"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

import type { OrganizerEvent } from "@/features/events/api/events"
import { applicationLink } from "@/features/events/lib/application-link"
import {
  REGISTRATION_SCHEDULE_ANCHOR,
  registrationDateTime,
} from "@/features/events/lib/registration-launch"

// Figma: Přehled · přihlášky spuštěné, odkaz · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28129-29239
// Figma: Přehled · pozastaveno · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28331-233089 (mobile 28331-233188)
// Figma: Přehled · naplánováno · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28422-65313 / https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28422-65916
export function RegistrationShareLink({ event }: { event: OrganizerEvent }) {
  const link = applicationLink(event.publicToken)
  const isScheduled = Boolean(event.scheduledRegistrationAt)
  const { t } = useTranslation("events")
  const headingId = useId()

  return (
    <Card className="gap-3 p-4">
      {event.scheduledRegistrationAt && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="font-semibold">
            {t("registration.overviewScheduled", {
              dateTime: registrationDateTime(event.scheduledRegistrationAt),
            })}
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
        </div>
      )}
      <h2
        id={headingId}
        className={cn(
          "font-semibold tracking-tight",
          !event.applicationsOpen && "text-sm font-normal text-muted-foreground",
        )}
      >
        {t(
          event.registrationPaused || !event.applicationsOpen
            ? "overview.ready.pausedTitle"
            : "overview.ready.title",
        )}
      </h2>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <Input
          readOnly
          aria-labelledby={headingId}
          value={link.replace(/^https?:\/\//, "")}
          className="text-ellipsis focus:text-clip sm:flex-1"
          onFocus={(event) => event.currentTarget.select()}
        />
        <CopyButton
          value={link}
          label={t("overview.copyLink")}
          successMessage={t("overview.copied")}
          errorMessage={t("overview.copyFailed")}
          showLabel
          showIcon={false}
          variant="outline"
          size="lg"
        />
        <Button
          asChild
          variant="ghost"
          size="lg"
        >
          <a
            href={link}
            target="_blank"
            rel="noreferrer"
          >
            {t("overview.openPage")}
          </a>
        </Button>
      </div>
      {isScheduled && (
        <p className="text-sm text-muted-foreground">{t("overview.ready.scheduledHint")}</p>
      )}
    </Card>
  )
}
