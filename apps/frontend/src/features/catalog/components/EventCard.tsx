import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { DateTile } from "@/components/atoms/DateTile"
import { LogoSymbol } from "@/components/atoms/Logo"
import { PriceTag } from "@/components/atoms/PriceTag"
import { Card } from "@/components/ui/card"
import { formatDate } from "@/lib/date"
import { formatTermPrice } from "@/lib/money"
import { cn } from "@/lib/utils"

import { catalogEventPhotoUrl, type CatalogEvent } from "@/features/catalog/api/catalog"
import { eventDatesSummary } from "@/features/catalog/lib/catalog"

// Figma (Design system v2): Karta akce v katalogu · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27420-16517 (mobile 27421-16485)
// Figma (Design system v2): #972 / Katalog · kompaktní karty / Mobil · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28226-32759
// System B (2026-11-27): HF/01 catalog 22640-12072 (mobile 22640-12173), price tag 27719-4276, date tile 27719-4271.
/**
 * One published event; the whole card opens the event page. The photo corner carries the start of
 * the first term as a date tile, the price is an orange price tag; the open status is a tonal pill.
 */
export function EventCard({ event }: { event: CatalogEvent }) {
  const { t } = useTranslation("catalog")
  const dates = eventDatesSummary(event, (count, months) =>
    t("list.termsSummary", { count, months }),
  )
  const hasOneTerm = event.terms.length === 1
  const firstTerm = event.terms[0]

  return (
    <Link
      to={ROUTES.event}
      params={{ publicToken: event.publicToken }}
      className="group block h-full lift rounded-lg outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid"
    >
      <Card className="relative h-full flex-row gap-0 overflow-hidden p-0 md:flex-col">
        <div className="relative w-28 shrink-0 bg-wash md:h-49 md:w-full md:border-b md:border-border-strong">
          {event.hasPhoto ? (
            <img
              src={catalogEventPhotoUrl(event.publicToken)}
              alt=""
              loading="lazy"
              className="absolute inset-0 size-full object-cover md:static"
            />
          ) : (
            <div className="absolute inset-0 flex size-full items-center justify-center md:static">
              <LogoSymbol className="size-10 text-logo-symbol" />
            </div>
          )}
          {firstTerm ? (
            <DateTile
              date={firstTerm.startsOn}
              className="absolute top-2 left-2 md:top-3 md:right-3 md:left-auto"
            />
          ) : null}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1 p-3 md:flex-none md:gap-2 md:p-4">
          <span
            data-open={event.isOpenForApplications}
            className={cn(
              "flex w-fit items-center gap-1.5 rounded-full border py-1 pr-2.5 pl-2 text-xs font-medium md:absolute md:top-3 md:left-3",
              event.isOpenForApplications
                ? "border-transparent bg-status-success-bg"
                : "border-border bg-card",
            )}
          >
            <span
              aria-hidden
              className={cn(
                "size-2 shrink-0 rounded-full",
                event.isOpenForApplications ? "bg-status-success" : "bg-muted-foreground",
              )}
            />
            {t(event.isOpenForApplications ? "list.statusOpen" : "list.statusClosed")}
          </span>
          <span className="sr-only">{event.organizationName}</span>
          <h3 className="text-base/6 font-semibold tracking-tight max-md:line-clamp-2 max-md:wrap-anywhere md:truncate md:text-lg/6.5">
            {event.name}
          </h3>
          <div className="flex flex-col text-sm text-muted-foreground max-md:wrap-anywhere md:gap-0.5">
            {dates ? <p>{dates}</p> : null}
            {/* The date tile is aria-hidden; with several terms its date isn't in the text above. */}
            {firstTerm && !hasOneTerm ? (
              <p className="sr-only">
                {t("list.firstTermStart", { date: formatDate(firstTerm.startsOn) })}
              </p>
            ) : null}
            {event.location ? <p>{event.location}</p> : null}
          </div>
          {event.fromPriceCzk !== null ? (
            <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <PriceTag>
                {hasOneTerm ? null : `${t("price.from")} `}
                {formatTermPrice(event.fromPriceCzk)}
              </PriceTag>{" "}
              {t("price.perParticipant")}
            </p>
          ) : null}
        </div>
      </Card>
    </Link>
  )
}
