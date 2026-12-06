import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { ArrowRight } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

import { transportParticipantsQueryOptions } from "@/features/transport/api/transport"

const MOBILE_PREVIEW_SIZE = 4
const DESKTOP_PREVIEW_SIZE = 8

// Figma: #760 Spoj · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27803-6088 (360 px: 27803-6114)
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

  return (
    <>
      <ul className="grid lg:grid-cols-2 lg:gap-x-6">
        {participants.slice(0, DESKTOP_PREVIEW_SIZE).map(({ applicationId, name }, index) => (
          <li
            key={applicationId}
            className={cn(
              "min-w-0",
              index >= 2 && "lg:border-t",
              index > 0 && "max-lg:border-t",
              index >= MOBILE_PREVIEW_SIZE && "max-lg:hidden",
            )}
          >
            <Link
              to={ROUTES.organizer.application}
              params={{ eventId, applicationId }}
              className="flex min-h-control items-center rounded-sm px-2 py-2 text-sm font-medium wrap-anywhere text-link underline underline-offset-4 hover:bg-action-subtle"
            >
              {name}
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
        <Button
          asChild
          variant="outline"
          size="lg"
        >
          <Link
            to={ROUTES.organizer.eventTransportParticipants}
            params={{ eventId, transportId }}
          >
            {t("showParticipants")}
            <ArrowRight aria-hidden />
          </Link>
        </Button>
        {participants.length > MOBILE_PREVIEW_SIZE && (
          <span className="text-sm text-muted-foreground lg:hidden">
            {t("moreParticipants", { count: participants.length - MOBILE_PREVIEW_SIZE })}
          </span>
        )}
        {participants.length > DESKTOP_PREVIEW_SIZE && (
          <span className="text-sm text-muted-foreground max-lg:hidden">
            {t("moreParticipants", { count: participants.length - DESKTOP_PREVIEW_SIZE })}
          </span>
        )}
      </div>
    </>
  )
}
