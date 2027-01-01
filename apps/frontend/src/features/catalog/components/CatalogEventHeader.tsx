import { useState } from "react"
import { ChevronDown, MapPin } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { CopyButton } from "@/components/atoms/CopyButton"
import { BackLink } from "@/components/molecules/BackLink"
import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"

import type { CatalogEventDetail } from "@/features/catalog/api/catalog"

/** Name of the event, who organizes it and where, with the contact folded away. */
export function CatalogEventHeader({ event }: { event: CatalogEventDetail }) {
  const { t } = useTranslation("catalog")
  const [isContactOpen, setIsContactOpen] = useState(false)
  const hasContact = Boolean(event.contactEmail) || Boolean(event.contactPhone)

  return (
    <header className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <BackLink to={ROUTES.catalog}>{t("event.back")}</BackLink>
        <CopyButton
          value={new URL(window.location.pathname, window.location.origin).href}
          label={t("event.copyLink")}
          showLabel
          shouldHideLabelBelowMd
        />
      </div>
      <h1 className="text-2xl font-bold tracking-tight wrap-anywhere md:text-3xl/10">
        {event.name}
      </h1>
      <Collapsible
        open={isContactOpen}
        onOpenChange={setIsContactOpen}
        className="flex flex-col gap-3"
      >
        <div className="flex flex-col items-start gap-1 md:flex-row md:flex-wrap md:items-center md:gap-x-4">
          <p className="text-muted-foreground">
            {t("event.organizedBy")}{" "}
            <span className="font-medium text-foreground">{event.organizationName}</span>
          </p>
          {event.location ? (
            <p className="flex items-center gap-2 text-muted-foreground">
              <MapPin
                aria-hidden
                className="size-4 shrink-0"
              />
              {event.location}
            </p>
          ) : null}
          {hasContact ? (
            <CollapsibleTrigger asChild>
              <Button
                variant="outline"
                size="lg"
              >
                {t(isContactOpen ? "event.contactHide" : "event.contactShow")}
                <ChevronDown
                  aria-hidden
                  className={isContactOpen ? "size-4 rotate-180" : "size-4"}
                />
              </Button>
            </CollapsibleTrigger>
          ) : null}
        </div>
        <CollapsibleContent>
          <dl className="flex flex-col gap-3">
            {event.contactEmail ? (
              <div className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-3">
                <dt className="min-w-18 text-sm text-muted-foreground">{t("event.email")}</dt>
                <dd>
                  <a
                    className="break-all text-link underline underline-offset-4"
                    href={`mailto:${event.contactEmail}`}
                  >
                    {event.contactEmail}
                  </a>
                </dd>
              </div>
            ) : null}
            {event.contactPhone ? (
              <div className="grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-3">
                <dt className="min-w-18 text-sm text-muted-foreground">{t("event.phone")}</dt>
                <dd>
                  <a
                    className="wrap-anywhere text-link underline underline-offset-4"
                    href={`tel:${event.contactPhone.replace(/\s+/g, "")}`}
                  >
                    {event.contactPhone}
                  </a>
                </dd>
              </div>
            ) : null}
          </dl>
        </CollapsibleContent>
      </Collapsible>
    </header>
  )
}
