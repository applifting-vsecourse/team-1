import { format, parseISO } from "date-fns"
import { TriangleAlert, Wallet } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { ErrorState } from "@/components/molecules/ErrorState"
import { SettingsCard } from "@/components/molecules/SettingsCard"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { currentLanguage } from "@/i18n"
import { formatDateRange } from "@/lib/date"
import { termLine } from "@/lib/term-label"

import type { OrganizerEvent } from "@/features/events/api/events"
import { PaymentDueDateField } from "@/features/events/components/PaymentDueDateField"
import { PaymentPeriodDaysField } from "@/features/events/components/PaymentPeriodDaysField"
import { usePaymentPeriodForm } from "@/features/events/hooks/usePaymentPeriodForm"
import { latestPaymentDate, paymentDateErrorParams } from "@/features/events/lib/payment-date"

// Figma: Splatnost · počet dní · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27789-252512 (mobile 27789-252693)
// Splatnost · pevné datum (27789-252802, 27789-252978), datum v minulosti (27789-253082, 27789-253258), uloženo (27789-253362, 27789-253548)
// Figma: Lhůta přesahuje začátek termínu · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28422-53787 (mobile 28422-54200)
export function PaymentPeriodForm({ event }: { event: OrganizerEvent }) {
  const { t } = useTranslation("events")
  const {
    days,
    daysError,
    shortened,
    isFixed,
    fields,
    isDirty,
    hasAttempted,
    mutation,
    changeMode,
    changeDays,
    changeDate,
    reset,
    submit,
  } = usePaymentPeriodForm(event)

  return (
    <SettingsCard
      icon={Wallet}
      title={t("paymentPeriod.title")}
      description={t("paymentPeriod.description")}
    >
      <form
        noValidate
        className="flex flex-1 flex-col gap-4"
        onSubmit={submit}
      >
        <RadioGroup
          aria-label={t("paymentPeriod.title")}
          value={isFixed ? "fixed" : "days"}
          onValueChange={(value) => changeMode(value === "fixed")}
          disabled={mutation.isPending}
        >
          <div className="flex flex-col gap-3">
            <Label
              className="min-h-8 gap-2 font-normal"
              htmlFor="payment-period-days-mode"
            >
              <RadioGroupItem
                id="payment-period-days-mode"
                value="days"
              />
              {t("paymentPeriod.daysMode")}
            </Label>
            {!isFixed ? (
              <>
                <PaymentPeriodDaysField
                  days={days}
                  isPending={mutation.isPending}
                  error={daysError}
                  onChange={changeDays}
                />
                {shortened.length ? (
                  <Alert
                    variant="warning"
                    className="ml-8 w-auto rounded-xl border-status-warning"
                  >
                    <TriangleAlert aria-hidden />
                    <AlertTitle>
                      {shortened.length === 2
                        ? t("paymentPeriod.shortenedPair")
                        : t("paymentPeriod.shortened", { count: shortened.length })}
                    </AlertTitle>
                    <AlertDescription className="text-foreground">
                      {shortened.map(({ term, deadline }) => (
                        <p key={term.id}>
                          {t("paymentPeriod.shortenedDate", {
                            range: formatDateRange(term.startsOn, term.endsOn, {
                              shouldShowYear: true,
                            }),
                            date: format(
                              parseISO(deadline),
                              currentLanguage() === "cs" ? "d. M." : "d MMM",
                            ),
                          })}
                        </p>
                      ))}
                    </AlertDescription>
                  </Alert>
                ) : null}
              </>
            ) : null}
          </div>
          <div className="flex flex-col gap-3">
            <Label
              className="min-h-8 gap-2 font-normal"
              htmlFor="payment-period-fixed-mode"
            >
              <RadioGroupItem
                id="payment-period-fixed-mode"
                value="fixed"
              />
              {t("paymentPeriod.fixedMode")}
            </Label>
            {isFixed && fields.length > 0 ? (
              <div className="ml-8 flex max-w-xs flex-col gap-4">
                <p className="font-medium">{t("paymentPeriod.termDates")}</p>
                {fields.map(({ term, value, error }) => (
                  <PaymentDueDateField
                    key={term.id}
                    id={`payment-due-${term.id}`}
                    label={`${termLine(term)} *`}
                    value={value}
                    isDisabled={mutation.isPending}
                    onChange={(next) => changeDate(term.id, next)}
                    error={
                      hasAttempted && error ? t(error, paymentDateErrorParams(term.startsOn)) : null
                    }
                    period={term}
                    max={latestPaymentDate(term.startsOn)}
                  />
                ))}
              </div>
            ) : null}
          </div>
        </RadioGroup>
        <p className="text-sm text-muted-foreground">{t("paymentPeriod.hint")}</p>
        {mutation.isError ? (
          <ErrorState
            title={t("paymentPeriod.saveFailed")}
            error={mutation.error}
          />
        ) : null}
        <div className="flex flex-col gap-3 sm:flex-row-reverse">
          <PendingButton
            type="submit"
            size="lg"
            className="sm:flex-1"
            isPending={mutation.isPending}
            disabled={!isDirty}
          >
            {t("paymentPeriod.save")}
          </PendingButton>
          <Button
            type="button"
            variant="ghost"
            size="lg"
            className="sm:flex-1"
            disabled={mutation.isPending || !isDirty}
            onClick={reset}
          >
            {t("paymentPeriod.revert")}
          </Button>
        </div>
      </form>
    </SettingsCard>
  )
}
