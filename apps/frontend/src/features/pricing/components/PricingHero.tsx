import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import TermsIllustration from "@/assets/illustrations/terms.svg?react"
import { PriceTag } from "@/components/atoms/PriceTag"
import { Button } from "@/components/ui/button"
import { formatCzk } from "@/lib/money"

// Figma (Design system v2): Úvod ceníku / Desktop · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28352-33030
// Figma (Design system v2): Úvod ceníku / Mobil · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28352-36679
export function PricingHero({ className }: { className: string }) {
  const { t } = useTranslation("pricing", { keyPrefix: "hero" })

  return (
    <section
      className={`${className} grid items-center gap-6 py-6 lg:grid-cols-[minmax(0,640px)_minmax(0,480px)] lg:gap-10 lg:py-16`}
    >
      <div className="flex flex-col gap-5 lg:gap-6">
        <p className="text-xs font-semibold tracking-widest text-muted-foreground uppercase">
          {t("label")}
        </p>
        <h1 className="text-4xl/10 font-bold tracking-tight lg:text-5xl/14">
          {t("title")} <br className="hidden lg:block" />
          <span className="brand-highlight">{t("titleAccent")}</span>
        </h1>
        <p className="text-muted-foreground lg:text-lg">{t("description")}</p>
        <div className="flex flex-col gap-4">
          <div className="space-y-1">
            <p className="font-semibold">{t("firstEvent")}</p>
            <p className="text-sm text-muted-foreground">{t("firstEventDetails")}</p>
          </div>
          <Button
            asChild
            size="xl"
            className="lg:self-start lg:text-sm lg:font-medium"
          >
            <Link to={ROUTES.organizer.register}>{t("register")}</Link>
          </Button>
        </div>
      </div>
      <div
        aria-hidden
        className="relative mx-auto w-full max-w-82 lg:max-w-120"
      >
        <TermsIllustration className="h-auto w-full" />
        <PriceTag className="absolute top-[6%] right-[8%] -rotate-8 lg:right-[7%] lg:rounded-control lg:px-3 lg:text-xl">
          {t("firstEventTag", { amount: formatCzk(0) })}
        </PriceTag>
      </div>
    </section>
  )
}
