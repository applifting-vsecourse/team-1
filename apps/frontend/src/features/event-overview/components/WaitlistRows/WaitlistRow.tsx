import { Link, type LinkProps } from "@tanstack/react-router"
import { ChevronDown, ChevronRight } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { formatDate } from "@/lib/date"
import { cn } from "@/lib/utils"

import type { ListedApplication } from "@/features/event-overview/api/applications"
import type { WaitlistOffer } from "@/features/event-overview/components/WaitlistRows/hooks/useWaitlistOffers"
import { WaitlistOfferAction } from "@/features/event-overview/components/WaitlistRows/WaitlistOfferAction"
import { WaitlistTermLine } from "@/features/event-overview/components/WaitlistRows/WaitlistTermLine"
import { WaitlistTermRows } from "@/features/event-overview/components/WaitlistRows/WaitlistTermRows"

export function WaitlistRow({
  row,
  termId,
  offers,
  link,
  onConfirm,
}: {
  row: ListedApplication
  termId?: string
  offers: WaitlistOffer[]
  link: LinkProps
  onConfirm: (offer: WaitlistOffer) => void
}) {
  const { t } = useTranslation("eventOverview")
  const name = `${row.firstName} ${row.lastName}`
  const waitlisted = row.terms.filter(
    (term) => term.status === "WAITLISTED" && (!termId || term.id === termId),
  )
  const hasTermRows = waitlisted.length > 1 && offers.length > 0
  return (
    <Collapsible
      role="listitem"
      className="group relative grid gap-x-3 px-4 py-2 hover:bg-muted sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
    >
      <div className={cn("min-w-0 wrap-anywhere", hasTermRows && "sm:col-span-2")}>
        <div className="flex items-center gap-1">
          <Link
            {...link}
            className="text-sm font-semibold underline-offset-2 after:absolute after:inset-0 hover:underline"
          >
            {name}
            <ChevronRight
              className="absolute top-4 right-3 size-4 text-muted-foreground"
              aria-hidden
            />
          </Link>
          <CollapsibleTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              className="relative"
              aria-label={t("applications.participantInfo", { name })}
            >
              <ChevronDown
                className="group-data-[state=open]:rotate-180"
                aria-hidden
              />
            </Button>
          </CollapsibleTrigger>
        </div>
        {hasTermRows ? (
          <WaitlistTermRows
            name={name}
            terms={waitlisted}
            offers={offers}
            onConfirm={onConfirm}
          />
        ) : (
          waitlisted.map((term) => (
            <WaitlistTermLine
              key={term.id}
              term={term}
            />
          ))
        )}
        <CollapsibleContent className="relative py-1 text-sm text-muted-foreground">
          <p>
            {formatDate(row.birthDate)} ·{" "}
            {t(row.gender === "FEMALE" ? "applications.female" : "applications.male")}
          </p>
          <p>{row.email}</p>
          <p>{t("applications.receivedOn", { date: formatDate(row.submittedAt) })}</p>
        </CollapsibleContent>
      </div>
      {!hasTermRows && offers.length > 0 && (
        <div className="mr-5 flex flex-col items-start gap-2 max-sm:mt-2 sm:items-end">
          {offers.map((offer) => (
            <WaitlistOfferAction
              key={offer.term.id}
              name={name}
              offer={offer}
              onConfirm={onConfirm}
            />
          ))}
        </div>
      )}
    </Collapsible>
  )
}
