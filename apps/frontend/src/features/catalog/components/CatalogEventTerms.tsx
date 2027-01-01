import { useState } from "react"
import { TriangleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { DateTile } from "@/components/atoms/DateTile"
import { RegistrationNotice } from "@/components/molecules/RegistrationNotice"
import { Alert, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { COMPACT_LIMITS, compactList } from "@/lib/compact-list"
import { formatTermPrice } from "@/lib/money"
import { isAwaitingLaunch } from "@/lib/public-registration"
import { termDates, termName } from "@/lib/term-label"
import { cn } from "@/lib/utils"

import type { CatalogEventDetail } from "@/features/catalog/api/catalog"
import { ApplyLink } from "@/features/catalog/components/ApplyLink"

/** Up to this many terms the card sticks beside the description, as drawn. */
const STICKY_TERMS = 3

/** The application card: the terms with their prices and the way to apply. */
export function CatalogEventTerms({ event }: { event: CatalogEventDetail }) {
  const { t } = useTranslation(["catalog", "errors"])
  const [isTermsExpanded, setIsTermsExpanded] = useState(false)
  const { visible: foldedTerms, hiddenCount } = compactList(event.terms, COMPACT_LIMITS.eventPage)
  const shownTerms = isTermsExpanded ? event.terms : foldedTerms
  // A long card would stick with its end, and the button, below the fold; only a short one sticks.
  const isSticky = event.terms.length <= STICKY_TERMS

  return (
    <Card className={cn("gap-3 p-4", isSticky && "md:sticky md:top-24")}>
      <h2 className="text-lg/6.5 font-semibold tracking-tight">{t("event.terms")}</h2>
      <div className="flex justify-between px-3 text-xs font-medium text-muted-foreground">
        <span>{t("event.termColumn")}</span>
        <span>{t("event.priceColumn")}</span>
      </div>
      <ul className="flex flex-col gap-2 text-sm">
        {shownTerms.map((term) => (
          <li
            key={term.id}
            className="flex items-center gap-3 rounded-md bg-wash p-3"
          >
            <DateTile date={term.startsOn} />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="font-medium tabular-nums">{termDates(term)}</span>
              {termName(term) ? (
                <span className="text-muted-foreground">{termName(term)}</span>
              ) : null}
            </span>
            <span className="font-semibold whitespace-nowrap tabular-nums">
              {formatTermPrice(term.priceCzk)}
            </span>
          </li>
        ))}
      </ul>
      {hiddenCount > 0 ? (
        <Button
          type="button"
          variant="outline"
          size="lg"
          className="w-full"
          aria-expanded={isTermsExpanded}
          onClick={() => setIsTermsExpanded(!isTermsExpanded)}
        >
          {isTermsExpanded
            ? t("event.showFewerTerms")
            : t("event.showMoreTerms", { count: hiddenCount })}
        </Button>
      ) : null}
      {isAwaitingLaunch(event) ? (
        <RegistrationNotice event={event} />
      ) : event.registrationPaused ? (
        <Alert
          variant="warning"
          className="border-status-warning/30"
        >
          <TriangleAlert aria-hidden />
          <AlertTitle>{t("errors:REGISTRATION_PAUSED")}</AlertTitle>
        </Alert>
      ) : (
        <>
          <Button
            asChild
            size="lg"
            className="w-full max-md:hidden"
          >
            <ApplyLink publicToken={event.publicToken} />
          </Button>
          <p className="text-center text-xs font-medium text-muted-foreground">
            {t("event.applyNote")}
          </p>
        </>
      )}
    </Card>
  )
}
