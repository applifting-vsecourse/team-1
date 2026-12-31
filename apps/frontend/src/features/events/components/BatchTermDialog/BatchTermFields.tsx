import { useTranslation } from "react-i18next"

import { DialogDescription } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { formatCzk } from "@/lib/money"

import { PaymentDueDateField } from "@/features/events/components/PaymentDueDateField"
import { TermDuplicationSummary } from "@/features/events/components/TermDuplicationSummary"
import { TermPeriodField } from "@/features/events/components/TermPeriodField"
import { MAX_TERM_PRICE_CZK } from "@/features/events/lib/term-price"

import { BatchTermFieldError } from "./BatchTermFieldError"
import { TermSeriesCountField } from "./TermSeriesCountField"
import { type BatchTermAction, type BatchTermState } from "./useBatchTermDialog"

// Figma: Série termínů · Nastavení · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28354-5039
export function BatchTermFields({
  eventId,
  id,
  action,
  state,
}: {
  eventId: string
  id: string
  action: BatchTermAction
  state: BatchTermState
}) {
  const { t } = useTranslation("events")
  const {
    source,
    isSeries,
    isPending,
    name,
    setName,
    price,
    setPrice,
    priceError,
    shouldIncludeExtraBeds,
    setIncludeExtraBeds,
  } = state
  const isPriceChange = action.kind === "price"
  return (
    <>
      {isPriceChange ? (
        <DialogDescription id={`${id}-description`}>
          {t("terms.batch.selectedTerms", { count: action.termIds.length })}
        </DialogDescription>
      ) : (
        <>
          <TermPeriodField
            id={id}
            label={t(isSeries ? "terms.batch.firstPeriod" : "terms.form.rangeLabel")}
            period={state.period}
            onChange={state.setPeriod}
            isPending={isPending}
            error={state.hasPeriodError ? t("terms.form.fieldRequired") : undefined}
          />
          {isSeries ? (
            <TermSeriesCountField
              id={id}
              state={state}
            />
          ) : null}
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${id}-name`}>{t("terms.form.name")}</Label>
            <Input
              id={`${id}-name`}
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={source ? t("terms.batch.duplicateNamePlaceholder") : undefined}
              disabled={isPending}
              maxLength={200}
            />
          </div>
        </>
      )}
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${id}-price`}>
          {t(isPriceChange ? "terms.batch.priceColumn" : "terms.form.price")}
        </Label>
        <div className="relative">
          <Input
            id={`${id}-price`}
            inputMode="numeric"
            required
            value={price}
            onChange={(event) => setPrice(event.target.value)}
            disabled={isPending}
            aria-invalid={priceError !== null}
            aria-describedby={priceError ? `${id}-price-error` : undefined}
            className="pr-16"
          />
          <span
            aria-hidden
            className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-sm text-muted-foreground"
          >
            {t("terms.batch.priceCurrency")}
          </span>
        </div>
        {priceError ? (
          <BatchTermFieldError id={`${id}-price-error`}>
            {t(priceError, { price: formatCzk(MAX_TERM_PRICE_CZK) })}
          </BatchTermFieldError>
        ) : null}
      </div>
      {state.firstPaymentPeriod ? (
        <PaymentDueDateField
          id={`${id}-payment-date`}
          label={t("paymentPeriod.date")}
          value={state.paymentDueOn}
          isDisabled={isPending}
          onChange={state.setPaymentDueOn}
          period={state.firstPaymentPeriod}
          max={state.latestPaymentDate}
          error={
            state.paymentDateError ? t(state.paymentDateError, state.paymentDateErrorParams) : null
          }
        />
      ) : null}
      {source ? (
        <TermDuplicationSummary
          eventId={eventId}
          termId={source.id}
          shouldIncludeExtraBeds={shouldIncludeExtraBeds}
          onIncludeExtraBedsChange={setIncludeExtraBeds}
          isDisabled={isPending}
        />
      ) : null}
    </>
  )
}
