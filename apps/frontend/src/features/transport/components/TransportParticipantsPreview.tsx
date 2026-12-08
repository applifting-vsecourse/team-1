import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

import { transportParticipantsQueryOptions } from "@/features/transport/api/transport"

const MOBILE_PREVIEW_SIZE = 4
const DESKTOP_PREVIEW_SIZE = 8

// Figma (Design system v2): #874 Spoje · kapacita a „v autobusu nebudou“ · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28020-36101 (360 px: 28020-37055)
export function TransportParticipantsPreview({
  eventId,
  transportId,
}: {
  eventId: string
  transportId: string
}) {
  const { t } = useTranslation("transport")
  const query = useQuery(transportParticipantsQueryOptions(eventId, transportId))

  if (!query.data) {
    return query.isError ? (
      <ErrorState
        title={t("loadFailed")}
        error={query.error}
        onRetry={() => {
          void query.refetch()
        }}
      />
    ) : (
      <LoadingState />
    )
  }
  const { participants } = query.data
  if (participants.length === 0) {
    return <p className="py-2 text-muted-foreground">{t("noParticipants")}</p>
  }

  const shown = participants.slice(0, DESKTOP_PREVIEW_SIZE)
  const mobileLast = Math.min(shown.length, MOBILE_PREVIEW_SIZE) - 1
  const firstColumnLast = Math.ceil(shown.length / 2) - 1
  const allLink = (count: number, className?: string) => (
    <Button
      asChild
      variant="ghost"
      size="lg"
      className={className}
    >
      <Link
        to={ROUTES.organizer.eventTransportParticipants}
        params={{ eventId, transportId }}
      >
        {count > 0 ? t("moreParticipants", { count }) : t("showParticipants")}
      </Link>
    </Button>
  )
  const mobileRest = Math.max(participants.length - MOBILE_PREVIEW_SIZE, 0)
  const desktopRest = Math.max(participants.length - DESKTOP_PREVIEW_SIZE, 0)

  return (
    <div className="px-3 lg:px-4">
      <ul className="lg:columns-2 lg:gap-12">
        {shown.map(({ applicationId, name }, index) => (
          <li
            key={applicationId}
            className={cn(
              "flex min-h-12 min-w-0 break-inside-avoid items-center border-b",
              index >= MOBILE_PREVIEW_SIZE && "max-lg:hidden",
              index === mobileLast && "max-lg:border-b-0",
              (index === firstColumnLast || index === shown.length - 1) && "lg:border-b-0",
            )}
          >
            <Link
              to={ROUTES.organizer.application}
              params={{ eventId, applicationId }}
              className="rounded-sm p-1 text-base wrap-anywhere text-link underline focus-visible:outline-2 focus-visible:outline-ring"
            >
              {name}
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-1">
        {mobileRest === desktopRest ? (
          allLink(mobileRest)
        ) : (
          <>
            {allLink(mobileRest, "lg:hidden")}
            {allLink(desktopRest, "max-lg:hidden")}
          </>
        )}
      </div>
    </div>
  )
}
