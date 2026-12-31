import { Link } from "@tanstack/react-router"
import { ArrowRight } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { Button } from "@/components/ui/button"

import { PublicPageTerms } from "./PublicPageTerms"

export function TermsSection({ eventId }: { eventId: string }) {
  const { t } = useTranslation("events")
  return (
    <section className="grid items-center gap-3 border-t border-border pt-6 sm:grid-cols-[minmax(0,1fr)_auto]">
      <h4 className="text-base font-semibold tracking-tight">{t("publicPage.termsTitle")}</h4>
      <PublicPageTerms eventId={eventId} />
      <Button
        asChild
        variant="link"
        className="w-fit px-0 text-link underline sm:col-start-2 sm:row-start-1"
      >
        <Link
          to={ROUTES.organizer.eventTerms}
          params={{ eventId }}
        >
          {t("publicPage.editTerms")}
          <ArrowRight
            aria-hidden="true"
            className="size-4"
          />
        </Link>
      </Button>
    </section>
  )
}
