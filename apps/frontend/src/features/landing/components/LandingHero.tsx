import { useTranslation } from "react-i18next"

import { cn } from "@/lib/utils"

import { HeroIllustration } from "@/features/landing/components/HeroIllustration"
import { LandingCtas } from "@/features/landing/components/LandingCtas"
import { LANDING_CONTENT } from "@/features/landing/lib/layout"

// Figma (Design system): Landing page / CZ / Desktop · Hero · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=22640-10988
// Figma (Design system): Landing page / CZ / Mobile · Hero · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=22640-11542
export function LandingHero() {
  const { t } = useTranslation("landing")

  return (
    <section
      className={cn(
        LANDING_CONTENT,
        "grid items-center gap-5 pt-8 pb-6 lg:grid-cols-[minmax(0,560px)_minmax(0,600px)] lg:justify-between lg:py-16",
      )}
    >
      <div className="flex flex-col gap-5 lg:gap-6">
        <h1 className="text-4xl/11 font-bold tracking-tight lg:text-6xl/16">
          {t("title")} <span className="brand-highlight">{t("titleAccent")}</span>
        </h1>
        <p className="text-muted-foreground md:text-lg">{t("description")}</p>
        <LandingCtas />
      </div>
      <HeroIllustration />
    </section>
  )
}
