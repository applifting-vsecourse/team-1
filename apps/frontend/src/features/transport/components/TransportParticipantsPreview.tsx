import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { ArrowRight, ChevronRight } from "lucide-react"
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
      <ul className="grid gap-2 lg:grid-cols-2 lg:gap-x-4">
        {participants.slice(0, DESKTOP_PREVIEW_SIZE).map(({ applicationId, name }, index) => (
          <li
            key={applicationId}
            className={cn("min-w-0", index >= MOBILE_PREVIEW_SIZE && "max-lg:hidden")}
          >
            <Link
              to={ROUTES.organizer.application}
              params={{ eventId, applicationId }}
              className="flex h-full min-h-control items-center justify-between gap-2 rounded-md border px-3 py-2 text-sm font-medium text-link hover:bg-action-subtle focus-visible:outline-2 focus-visible:outline-ring"
            >
              <span className="wrap-anywhere">{name}</span>
              <ChevronRight
                aria-hidden
                className="size-4 shrink-0"
              />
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
