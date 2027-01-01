import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { isAwaitingLaunch } from "@/lib/public-registration"
import { cn } from "@/lib/utils"

import { eventQueryOptions } from "@/features/events/api/events"
import { EventSetupSteps } from "@/features/events/components/EventSetupSteps/EventSetupSteps"
import { canLaunchNow } from "@/features/events/lib/registration-launch"

import { RegistrationOverviewStatus } from "./RegistrationOverviewStatus"
import { RegistrationShareLink } from "./RegistrationShareLink"

// Figma: Přehled · připraveno 28047-19217 / 28047-19963, naplánováno před splněním
// 28122-25513 / 28122-26102, příprava bez naplánovaného času 28129-29501 / 28129-30098,
// přihlášky spuštěné, odkaz 28129-28488 / 28129-29239.
// https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28047-19217
export function EventSetup({ eventId }: { eventId: string }) {
  const { t } = useTranslation("events")
  const { data: event, isPending, error, refetch } = useQuery(eventQueryOptions(eventId))

  if (isPending) return <LoadingState />
  if (error) {
    return (
      <ErrorState
        title={t("overview.errorTitle")}
        error={error}
        onRetry={() => void refetch()}
      />
    )
  }

  const shouldShowChecklist =
    !event.applicationsOpen &&
    !(event.registrationLaunchedAt && event.allTermsStarted) &&
    !(event.scheduledRegistrationAt && canLaunchNow(event))

  const canShareBeforeLaunch = isAwaitingLaunch(event) && canLaunchNow(event)

  return (
    <div className={cn("flex flex-col gap-6", event.registrationPaused && "max-sm:gap-4")}>
      <RegistrationOverviewStatus event={event} />
      {event.applicationsOpen || canShareBeforeLaunch ? (
        <RegistrationShareLink
          key={event.id}
          event={event}
        />
      ) : null}
      {shouldShowChecklist ? <EventSetupSteps event={event} /> : null}
    </div>
  )
}
