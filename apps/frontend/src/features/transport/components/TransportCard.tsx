import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { Ellipsis, MapPin } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { DateTile } from "@/components/atoms/DateTile"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { sectionMenuItemClassName } from "@/components/molecules/SectionActions"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { formatDate, formatTime } from "@/lib/date"
import { cn } from "@/lib/utils"

import {
  transportParticipantsQueryOptions,
  type TransportSummary,
} from "@/features/transport/api/transport"

const MOBILE_PREVIEW_SIZE = 4
const DESKTOP_PREVIEW_SIZE = 8

// Figma: #760 Spoj · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27803-6088 (360 px: 27803-6114; menu: 27803-6424 / 27803-6450)
// Figma: #55 Doprava · Vytisknout seznam spoje · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27789-254901 (360 px: 27789-254932)
export function TransportCard({
  eventId,
  transport,
  isPrintPreparing,
  onPrint,
  onEdit,
  onDelete,
}: {
  eventId: string
  transport: TransportSummary
  isPrintPreparing: boolean
  onPrint: () => void
  onEdit: () => void
  onDelete: () => void
}) {
  const { t } = useTranslation("transport")
  const { departureAt, departurePlace, id, participantsCount } = transport
  const name = transport.kind === "OWN" ? t("own") : transport.name

  return (
    <Card className="relative isolate min-w-0 p-4 lg:px-5">
      <Accordion
        type="single"
        collapsible
      >
        <AccordionItem
          value={id}
          className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2 gap-y-3 lg:grid-cols-[minmax(0,1fr)_auto_auto] lg:items-center"
        >
          <div className="col-start-1 row-start-1 flex min-w-0 items-start gap-4">
            {departureAt ? (
              <DateTile date={departureAt} />
            ) : (
              <span
                aria-hidden
                className="grid size-12 shrink-0 place-items-center rounded-md border border-dashed bg-action-subtle text-muted-foreground"
              >
                —
              </span>
            )}
            <div className="min-w-0">
              <h2 className="text-lg/6.5 font-semibold wrap-anywhere">{name}</h2>
              <div className="mt-1 flex flex-col gap-1 empty:hidden lg:flex-row lg:flex-wrap lg:items-center lg:gap-x-3">
                {departureAt ? (
                  <time
                    dateTime={departureAt}
                    className="font-semibold tabular-nums"
                  >
                    <span className="sr-only">{formatDate(departureAt)} </span>
                    {formatTime(departureAt)}
                  </time>
                ) : null}
                {departurePlace ? (
                  <span className="flex min-w-0 items-start gap-2 text-sm/5 font-medium wrap-anywhere">
                    <MapPin
                      aria-hidden
                      className="size-5 shrink-0 text-muted-foreground"
                    />
                    {departurePlace}
                  </span>
                ) : null}
              </div>
            </div>
          </div>
          <div className="col-span-full row-start-2 justify-self-start lg:col-span-1 lg:col-start-2 lg:row-start-1">
            {/* Share the accordion's focus and expanded state across the whole row. */}
            <AccordionTrigger className="min-h-control items-center gap-3 px-1 py-0 text-base font-normal text-link underline underline-offset-2 after:absolute after:inset-0 after:cursor-pointer after:content-[''] [&>svg]:size-5">
              <span>
                {t("participantCount", { count: participantsCount })}
                <span className="sr-only"> · {name}</span>
              </span>
            </AccordionTrigger>
          </div>
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon-lg"
                aria-label={t("actionsOf", { name })}
                className="z-10 col-start-2 row-start-1 text-muted-foreground lg:col-start-3"
              >
                <Ellipsis aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="w-60"
            >
              <DropdownMenuItem
                className={sectionMenuItemClassName}
                onSelect={onEdit}
              >
                {t("editAction")}
              </DropdownMenuItem>
              {transport.kind === "SCHEDULED" && (
                <DropdownMenuItem
                  className={sectionMenuItemClassName}
                  disabled={isPrintPreparing}
                  onSelect={onPrint}
                >
                  {t("printChecklist.action")}
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                className={sectionMenuItemClassName}
                variant="destructive"
                onSelect={onDelete}
              >
                {t("deleteAction")}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <div className="relative z-10 col-span-full has-[[hidden]]:hidden">
            <AccordionContent className="border-t pt-2 pb-0">
              <ParticipantsPreview
                eventId={eventId}
                transportId={id}
              />
            </AccordionContent>
          </div>
        </AccordionItem>
      </Accordion>
    </Card>
  )
}

function ParticipantsPreview({ eventId, transportId }: { eventId: string; transportId: string }) {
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
      <ul className="grid px-2 lg:grid-flow-col lg:grid-cols-2 lg:grid-rows-4 lg:gap-x-12">
        {participants.slice(0, DESKTOP_PREVIEW_SIZE).map(({ applicationId, name }, index) => (
          <li
            key={applicationId}
            className={cn(
              "min-w-0 border-b last:border-b-0",
              index === MOBILE_PREVIEW_SIZE - 1 && "border-b-0",
              index >= MOBILE_PREVIEW_SIZE && "max-lg:hidden",
            )}
          >
            <Link
              to={ROUTES.organizer.application}
              params={{ eventId, applicationId }}
              className="flex min-h-control items-center px-1 py-2 text-base wrap-anywhere text-link underline underline-offset-2"
            >
              {name}
            </Link>
          </li>
        ))}
      </ul>
      <Button
        asChild
        variant="ghost"
        size="lg"
        className="mt-1 text-sm"
      >
        <Link
          to={ROUTES.organizer.eventTransportParticipants}
          params={{ eventId, transportId }}
        >
          <span className="lg:hidden">
            {participants.length > MOBILE_PREVIEW_SIZE
              ? t("moreParticipants", { count: participants.length - MOBILE_PREVIEW_SIZE })
              : t("showParticipants")}
          </span>
          <span className="max-lg:hidden">
            {participants.length > DESKTOP_PREVIEW_SIZE
              ? t("moreParticipants", { count: participants.length - DESKTOP_PREVIEW_SIZE })
              : t("showParticipants")}
          </span>
        </Link>
      </Button>
    </>
  )
}
