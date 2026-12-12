import { useTranslation } from "react-i18next"

import { Card } from "@/components/ui/card"

import { ModuleCard } from "@/features/pricing/components/ModuleCard"
import { ParticipantPrice } from "@/features/pricing/components/ParticipantPrice"
import { PricingHero } from "@/features/pricing/components/PricingHero"

const ADDONS = [
  { id: "payments", price: 15 },
  { id: "logistics", price: 15 },
  { id: "economics", price: 20 },
] as const

const BASE_PRICE = 30
const FULL_PRICE = ADDONS.reduce((total, { price }) => total + price, BASE_PRICE)
const CONTENT = "mx-auto w-full max-w-312 px-4 md:px-6"

// Figma (Design system v2): Moduly · pás bg/subtle / Desktop · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28352-33062
// Figma (Design system v2): Moduly · pás bg/subtle / Mobil · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28352-36710
export function PricingContent() {
  const { t } = useTranslation("pricing")
  return (
    <>
      <PricingHero className={CONTENT} />
      <section className="bg-muted">
        <div className={`${CONTENT} space-y-6 py-8 lg:space-y-10 lg:py-16`}>
          <h2 className="text-2xl font-semibold tracking-tight lg:text-center lg:text-4xl lg:font-bold">
            {t("modulesHeading")}
          </h2>
          <div className="grid gap-6 lg:grid-cols-4 lg:grid-rows-[auto_1fr] lg:gap-y-4">
            <div className="grid gap-3 lg:row-span-2 lg:grid-rows-subgrid">
              <p className="text-sm font-semibold text-muted-foreground">{t("baseHeading")}</p>
              <ModuleCard
                id="base"
                price={BASE_PRICE}
              />
            </div>
            <div className="grid gap-3 lg:col-span-3 lg:row-span-2 lg:grid-cols-subgrid lg:grid-rows-subgrid lg:gap-x-6">
              <p className="text-sm font-semibold text-muted-foreground lg:col-span-3">
                {t("addonsHeading")}
              </p>
              {ADDONS.map(({ id, price }) => (
                <ModuleCard
                  key={id}
                  id={id}
                  price={price}
                />
              ))}
            </div>
          </div>
          <Card className="gap-4 p-5 md:flex-row md:items-center md:gap-10 md:p-6">
            <div className="shrink-0 space-y-1">
              <h3 className="font-semibold">{t("summary.allModules")}</h3>
              <ParticipantPrice amount={FULL_PRICE} />
            </div>
            <div className="space-y-2 border-t border-border pt-4 text-sm text-muted-foreground md:border-t-0 md:pt-0">
              <p>{t("summary.vat")}</p>
              <p>{t("summary.participantRule")}</p>
              <p>{t("summary.moduleRule")}</p>
            </div>
          </Card>
        </div>
      </section>
    </>
  )
}
