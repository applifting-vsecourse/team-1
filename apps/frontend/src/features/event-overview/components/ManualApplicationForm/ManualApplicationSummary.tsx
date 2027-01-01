import { Link } from "@tanstack/react-router"
import { useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { PendingButton } from "@/components/atoms/PendingButton"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { formatCzk } from "@/lib/money"
import { termTitle } from "@/lib/term-label"

import { ManualSaveError } from "@/features/event-overview/components/ManualApplicationForm/ManualSaveError"
import {
  manualApplicationSummary,
  type ManualApplicationFormApi,
  type ManualTermOption,
} from "@/features/event-overview/lib/manual-application"

export function ManualApplicationSummary({
  form,
  eventId,
  terms,
  isPending,
  error,
}: {
  form: ManualApplicationFormApi
  eventId: string
  terms: ManualTermOption[]
  isPending: boolean
  error: Error | null
}) {
  const { t } = useTranslation(["eventOverview", "common"])
  const [firstName, lastName, statuses] = useWatch({
    control: form.control,
    name: ["firstName", "lastName", "statuses"],
  })
  const { chosen, totalCzk } = manualApplicationSummary(terms, statuses)
  return (
    <Card className="gap-4 p-4 md:p-6 lg:sticky lg:top-20">
      <h3 className="text-2xl font-bold tracking-tight">{t("manual.summary")}</h3>
      <p>
        {[`${firstName} ${lastName}`.trim(), t("manual.summaryTerms", { count: chosen.length })]
          .filter(Boolean)
          .join(" · ")}
      </p>
      {chosen.map(({ term, status, dueCzk }) => (
        <div
          key={term.id}
          className="flex flex-col gap-2"
        >
          <span className="text-sm text-muted-foreground">{termTitle(term)}</span>
          <span>
            {t(status === "CONFIRMED" ? "manual.statusConfirmed" : "manual.statusWaitlisted")} ·{" "}
            {formatCzk(dueCzk)}
          </span>
        </div>
      ))}
      <div className="flex flex-col gap-2">
        <span className="text-sm text-muted-foreground">{t("manual.summaryTotal")}</span>
        <span>{formatCzk(totalCzk)}</span>
      </div>
      {chosen.some(({ status }) => status === "WAITLISTED") ? (
        <p className="text-muted-foreground">{t("manual.summaryWaitlistNote")}</p>
      ) : null}
      <ManualSaveError error={error} />
      <PendingButton
        type="submit"
        size="lg"
        isPending={isPending}
      >
        {isPending ? t("state.saving", { ns: "common" }) : t("manual.create")}
      </PendingButton>
      <Button
        asChild
        variant="ghost"
        size="lg"
      >
        <Link
          to={ROUTES.organizer.eventApplications}
          params={{ eventId }}
        >
          {t("manual.cancel")}
        </Link>
      </Button>
    </Card>
  )
}
