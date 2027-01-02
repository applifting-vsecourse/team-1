import { Check } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Card } from "@/components/ui/card"
import { ALL_MODULES_PRICE_CZK, MODULE_PRICES_CZK } from "@/lib/event-modules"
import { formatCzk } from "@/lib/money"

import { ModuleCard } from "@/features/pricing/components/ModuleCard"
import { PricingHero } from "@/features/pricing/components/PricingHero"

const ADDONS = [
  { id: "payments", price: MODULE_PRICES_CZK.payments },
  { id: "logistics", price: MODULE_PRICES_CZK.documentsLogistics },
  { id: "economics", price: MODULE_PRICES_CZK.economics },
] as const

const BASE_PRICE = MODULE_PRICES_CZK.base
const CONTENT = "mx-auto w-full max-w-312 px-4 md:px-6"

// Figma (Design system v2): Ceník · první akce zdarma před cenami / Desktop · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28424-57732
// Figma (Design system v2): Ceník · první akce zdarma před cenami / Mobil · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28424-58003
export function PricingContent() {
  const { t } = useTranslation("pricing")
  return (
    <>
      <PricingHero className={CONTENT} />
      <section className="bg-muted">
        <div className={`${CONTENT} space-y-6 py-8 lg:space-y-10 lg:py-16`}>
          <Card className="gap-6 bg-accent p-5 lg:flex-row lg:items-center lg:gap-12 lg:px-12 lg:py-10">
            <div className="flex-1 space-y-4">
              <h2 className="text-2xl font-bold tracking-tight lg:text-4xl">
                <span className="brand-highlight">{t("hero.firstEvent")}</span>
              </h2>
              <p className="lg:text-lg">{t("trial.benefit")}</p>
              <p className="flex flex-wrap items-baseline gap-x-3">
                <strong className="text-5xl tracking-tight whitespace-nowrap lg:text-6xl">
                  {formatCzk(0)}
                </strong>
                <span className="lg:text-lg">{t("trial.unit")}</span>
              </p>
              <p className="text-sm">{t("trial.rule")}</p>
            </div>
            <ul className="divide-y divide-border border-t border-border pt-3 lg:w-5/11 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-12">
              {(["modules", "participants", "terms", "duration"] as const).map((key) => (
                <li
                  key={key}
                  className="flex items-center gap-3 py-3.5 text-sm lg:text-base"
                >
                  <Check
                    aria-hidden
                    className="size-4 shrink-0 text-muted-foreground"
                  />
                  {t(`trial.${key}`)}
                </li>
              ))}
            </ul>
          </Card>
          <Card className="gap-6 p-5 lg:flex-row lg:items-center lg:gap-12 lg:px-12 lg:py-10">
            <div className="flex-1 space-y-4">
              <h2 className="text-2xl font-bold tracking-tight lg:text-4xl">
                <span className="brand-highlight">{t("summary.allModules")}</span>
              </h2>
              <p className="text-muted-foreground lg:text-lg">{t("summary.benefit")}</p>
              <p className="flex flex-wrap items-baseline gap-x-3">
                <strong className="text-5xl tracking-tight whitespace-nowrap lg:text-6xl">
                  {formatCzk(ALL_MODULES_PRICE_CZK)}
                </strong>
                <span className="text-muted-foreground lg:text-lg">{t("perParticipant")}</span>
              </p>
              <p className="text-sm text-muted-foreground">{t("summary.total")}</p>
            </div>
            <ul className="divide-y divide-border border-t border-border pt-3 lg:w-5/11 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-12">
              {([{ id: "base", price: BASE_PRICE }, ...ADDONS] as const).map(({ id, price }) => (
                <li
                  key={id}
                  className="flex items-center gap-2 py-3.5 text-sm lg:text-base"
                >
                  <Check
                    aria-hidden
                    className="size-4 shrink-0 text-muted-foreground"
                  />
                  {t(`modules.${id}.name`)}
                  <span className="ml-auto font-semibold whitespace-nowrap">
                    {id === "base" ? "" : "+"}
                    {formatCzk(price)}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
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
        </div>
      </section>
      <section className={`${CONTENT} space-y-8 py-8 lg:py-16`}>
        <div className="space-y-2">
          <h2 className="text-xl font-semibold lg:text-2xl">{t("summary.heading")}</h2>
          <p>{t("summary.vat")}</p>
        </div>
        <div className="grid gap-6 lg:grid-cols-3 lg:gap-10">
          {(
            [
              ["includedTitle", "confirmed"],
              ["excludedTitle", "excluded"],
              ["modulesTitle", "moduleRule"],
            ] as const
          ).map(([title, copy]) => (
            <div
              key={title}
              className="space-y-1"
            >
              <h3 className="font-semibold">{t(`summary.${title}`)}</h3>
              <p className="text-sm text-muted-foreground">{t(`summary.${copy}`)}</p>
            </div>
          ))}
        </div>
        <div className="space-y-1 border-t border-border pt-6 text-sm">
          <h3 className="font-semibold">{t("summary.subscription")}</h3>
          <p className="text-muted-foreground">{t("summary.reason")}</p>
        </div>
      </section>
    </>
  )
}
