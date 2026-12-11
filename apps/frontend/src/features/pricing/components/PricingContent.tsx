import { Link } from "@tanstack/react-router"
import { Check } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import TermsIllustration from "@/assets/illustrations/terms.svg?react"
import { PriceTag } from "@/components/atoms/PriceTag"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { formatCzk } from "@/lib/money"

const ADDONS = [
  { id: "payments", price: 15 },
  { id: "logistics", price: 15 },
  { id: "economics", price: 20 },
] as const

const BASE_PRICE = 30
const FULL_PRICE = ADDONS.reduce((total, { price }) => total + price, BASE_PRICE)
const CONTENT = "mx-auto w-full max-w-312 px-4 md:px-6"

type ModuleId = "base" | (typeof ADDONS)[number]["id"]

function ParticipantPrice({ amount, isAddon = false }: { amount: number; isAddon?: boolean }) {
  const { t } = useTranslation("pricing")
  return (
    <p className="flex flex-wrap items-baseline gap-x-1.5">
      <strong className="text-3xl tracking-tight whitespace-nowrap">
        {isAddon ? "+" : ""}
        {formatCzk(amount)}
      </strong>
      <span className="text-sm text-muted-foreground">{t("perParticipant")}</span>
    </p>
  )
}

function ModuleCard({ id, price }: { id: ModuleId; price: number }) {
  const { t } = useTranslation("pricing")
  const isBase = id === "base"
  const features = t(`modules.${id}.features`, { returnObjects: true })

  return (
    <Card className="h-full gap-4 p-5 md:p-6">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-lg/6 font-semibold">{t(`modules.${id}.name`)}</h3>
        {isBase && <Badge>{t("required")}</Badge>}
      </div>
      <ParticipantPrice
        amount={price}
        isAddon={!isBase}
      />
      <p>{t(`modules.${id}.benefit`)}</p>
      <ul className="space-y-2 border-t border-border pt-4 text-sm">
        {features.map((feature) => (
          <li
            key={feature}
            className="flex items-start gap-2"
          >
            <Check
              aria-hidden
              className="mt-0.5 size-4 shrink-0 text-muted-foreground"
            />
            {feature}
          </li>
        ))}
      </ul>
    </Card>
  )
}

function PricingHero() {
  const { t } = useTranslation("pricing", { keyPrefix: "hero" })

  return (
    <section
      className={`${CONTENT} grid items-center gap-6 py-6 lg:grid-cols-[minmax(0,640px)_minmax(0,480px)] lg:gap-10 lg:py-16`}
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

export function PricingContent() {
  const { t } = useTranslation("pricing")
  return (
    <>
      <PricingHero />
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
            <div className="grid gap-3 lg:col-span-3 lg:row-span-2 lg:grid-cols-subgrid lg:grid-rows-subgrid">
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
