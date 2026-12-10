import { Ellipsis, MapPin, TriangleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { DateTile } from "@/components/atoms/DateTile"
import { sectionMenuItemClassName } from "@/components/molecules/SectionActions"
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { Badge } from "@/components/ui/badge"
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

import type { TransportSummary } from "@/features/transport/api/transport"

import { TransportAbsentList } from "./TransportAbsentList"
import { TransportParticipantsPreview } from "./TransportParticipantsPreview"

// Figma: #760 Spoj · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27803-6088 (360 px: 27803-6114; menu: 27803-6424 / 27803-6450)
// Figma: #55 Doprava · Vytisknout seznam spoje · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27789-254901 (360 px: 27789-254932)
// Figma (Design system v2): Spoje · kapacita · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28020-36101 (360 px: 28020-37055)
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
  const { absent, capacity, departureAt, departurePlace, exceededBy, id, participantsCount } =
    transport
  const hasCapacity = capacity !== null
  const name = transport.kind === "OWN" ? t("own") : transport.name

  return (
    <Card className="relative isolate min-w-0 p-4 lg:px-5">
      <Accordion
        type="single"
        collapsible
      >
        <AccordionItem
          value={id}
          className={cn(
            "grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-2 gap-y-3 lg:items-center",
            // The capacity gets its own column only on a card that shows one.
            hasCapacity
              ? "lg:grid-cols-[minmax(0,1fr)_12.5rem_auto_auto]"
              : "lg:grid-cols-[minmax(0,1fr)_auto_auto]",
          )}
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
          {hasCapacity ? (
            <div className="col-span-full flex flex-wrap items-center gap-x-3 gap-y-1 lg:col-span-1 lg:col-start-2 lg:row-start-1">
              <p className="text-sm font-medium">{t("capacityValue", { count: capacity })}</p>
              {exceededBy > 0 ? (
                <Badge variant="warning">
                  <TriangleAlert aria-hidden />
                  {t("exceededBy", { count: exceededBy })}
                </Badge>
              ) : null}
            </div>
          ) : null}
          <div
            className={cn(
              "col-span-full justify-self-start lg:col-span-1 lg:row-start-1",
              hasCapacity ? "lg:col-start-3" : "lg:col-start-2",
            )}
          >
            {/* Share the accordion's focus and expanded state across the whole row. */}
            <AccordionTrigger className="min-h-control items-center gap-2 px-2 py-0 text-base font-normal text-link after:absolute after:inset-0 after:cursor-pointer after:content-[''] hover:bg-action-subtle hover:no-underline [&>svg]:size-5">
              <span>
                <span className="underline">
                  {t("participantCount", { count: participantsCount })}
                </span>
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
                className={cn(
                  "z-10 col-start-2 row-start-1 text-muted-foreground",
                  hasCapacity ? "lg:col-start-4" : "lg:col-start-3",
                )}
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
            <AccordionContent className="border-t pt-3 pb-0">
              <TransportParticipantsPreview
                eventId={eventId}
                transportId={id}
              />
            </AccordionContent>
          </div>
          {absent.length > 0 && (
            // Above the row's stretched trigger, so the names can be clicked.
            <div className="relative z-10 col-span-full border-t">
              <TransportAbsentList
                eventId={eventId}
                transportName={name}
                absent={absent}
              />
            </div>
          )}
        </AccordionItem>
      </Accordion>
    </Card>
  )
}
