import { useTranslation } from "react-i18next"

import { DialogDescription } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { formatCzk } from "@/lib/money"

import { TermDuplicationSummary } from "@/features/events/components/TermDuplicationSummary"

import { BatchTermFieldError } from "./BatchTermFieldError"
import { BatchTermPeriodField } from "./BatchTermPeriodField"
import { TermSeriesCountField } from "./TermSeriesCountField"
import { MAX_TERM_PRICE_CZK, type BatchTermAction, type BatchTermState } from "./useBatchTermDialog"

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
    hasPriceError,
    isPriceTooHigh,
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
          <BatchTermPeriodField
            id={id}
            state={state}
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
            aria-invalid={hasPriceError}
            aria-describedby={hasPriceError ? `${id}-price-error` : undefined}
            className="pr-16"
          />
          <span
            aria-hidden
            className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-sm text-muted-foreground"
          >
            {t("terms.batch.priceCurrency")}
          </span>
        </div>
        {hasPriceError ? (
          <BatchTermFieldError id={`${id}-price-error`}>
            {isPriceTooHigh
              ? t("terms.batch.priceTooHigh", { price: formatCzk(MAX_TERM_PRICE_CZK) })
              : t("terms.form.priceRequired")}
          </BatchTermFieldError>
        ) : null}
      </div>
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
