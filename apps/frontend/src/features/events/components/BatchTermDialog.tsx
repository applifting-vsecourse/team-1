import { useId, useState } from "react"
import { addDays } from "date-fns"
import { CalendarDays, CircleAlert, Minus, Plus } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { CheckboxRow } from "@/components/molecules/CheckboxRow"
import { DialogStep } from "@/components/molecules/DialogStep"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { isoToLocalDate, localDateToIso } from "@/lib/date-input"
import { formatTermPrice } from "@/lib/money"
import { termDates } from "@/lib/term-label"
import { cn } from "@/lib/utils"

import type { EventTerm } from "@/features/events/api/terms"
import { TermRangeCalendar } from "@/features/events/components/TermRangeCalendar"
import { useBatchTermMutation } from "@/features/events/hooks/useTermMutations"

export type BatchTermAction =
  { kind: "series" } | { kind: "duplicate"; term: EventTerm } | { kind: "price"; termIds: string[] }

const MAX_SERIES_COUNT = 100
const DAYS_PER_WEEK = 7

function shiftPeriod(period: { startsOn: string; endsOn: string }, days: number) {
  const startsOn = isoToLocalDate(period.startsOn)
  const endsOn = isoToLocalDate(period.endsOn)
  return {
    startsOn: startsOn ? localDateToIso(addDays(startsOn, days)) : "",
    endsOn: endsOn ? localDateToIso(addDays(endsOn, days)) : "",
  }
}

// Figma v2: #735 Duplikace · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27829-7791 (mobile 27829-8155).
// Figma v2: Série termínů · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28354-5039 (360 px: 28354-5320), Kontrola (28354-5493, 28354-5778).
// Figma v2: #735 Hromadná cena · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27828-7904 (mobile 27828-8306).
export function BatchTermDialog({
  action,
  eventId,
  onClose,
  onSaved,
}: {
  action: BatchTermAction
  eventId: string
  onClose: () => void
  onSaved: (termIds: string[], count: number) => void
}) {
  const { t } = useTranslation(["events", "common"])
  const id = useId()
  const source = action.kind === "duplicate" ? action.term : undefined
  const isSeries = action.kind === "series"
  const isPriceChange = action.kind === "price"
  const [period, setPeriod] = useState(() =>
    source ? shiftPeriod(source, DAYS_PER_WEEK) : { startsOn: "", endsOn: "" },
  )
  const [isCalendarOpen, setCalendarOpen] = useState(false)
  const [name, setName] = useState(source?.name ?? "")
  const [price, setPrice] = useState(source ? String(source.priceCzk) : "")
  const [countText, setCountText] = useState("1")
  const [shouldIncludeExtraBeds, setIncludeExtraBeds] = useState(false)
  const [hasSubmitted, setSubmitted] = useState(false)
  const [isReviewing, setReviewing] = useState(false)
  const mutation = useBatchTermMutation(eventId)
  const isPending = mutation.isPending

  const hasPeriod = Boolean(period.startsOn && period.endsOn)
  const priceCzk = Number(price)
  const isValidPrice = /^\d+$/.test(price) && priceCzk <= 1_000_000
  const count = Number(countText)
  const isValidCount = /^\d+$/.test(countText) && count >= 1 && count <= MAX_SERIES_COUNT
  const seriesPeriods =
    isSeries && isReviewing
      ? Array.from({ length: count }, (_, index) => shiftPeriod(period, index * DAYS_PER_WEEK))
      : []
  const hasCountError = hasSubmitted && !isValidCount
  const hasPriceError = hasSubmitted && !isValidPrice
  const hasPeriodError = hasSubmitted && !hasPeriod

  const title = isSeries
    ? t("terms.batch.addSeries")
    : isPriceChange
      ? t("terms.batch.changePrice")
      : t("terms.batch.duplicateTitle")
  const submitLabel = isSeries
    ? t("terms.batch.seriesSubmit")
    : isPriceChange
      ? title
      : t("terms.batch.duplicate")

  const submit = () => {
    setSubmitted(true)
    if (isPending || !isValidPrice || (!isPriceChange && !hasPeriod)) return
    const input = { ...period, name, priceCzk }
    switch (action.kind) {
      case "price":
        if (action.termIds.length === 0) return
        mutation.mutate(
          { kind: "price", termIds: action.termIds, priceCzk },
          { onSuccess: (ids) => onSaved(ids, ids.length) },
        )
        break
      case "duplicate":
        mutation.mutate(
          {
            kind: "duplicate",
            termId: action.term.id,
            input: { ...input, includeExtraBeds: shouldIncludeExtraBeds },
          },
          { onSuccess: (ids) => onSaved(ids, 1) },
        )
        break
      case "series":
        if (!isValidCount) return
        if (!isReviewing) {
          setReviewing(true)
          return
        }
        mutation.mutate(
          {
            kind: "series",
            terms: seriesPeriods.map((dates) => ({ ...input, ...dates })),
          },
          { onSuccess: (ids) => onSaved(ids, count) },
        )
        break
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !isPending) onClose()
      }}
    >
      <DialogContent
        aria-describedby={isPriceChange ? `${id}-description` : undefined}
        className={cn(
          "sm:max-w-130",
          isSeries && "max-sm:p-5 max-sm:[&_[data-slot=dialog-close]]:right-5",
        )}
        closeButtonDisabled={isPending}
        onInteractOutside={(event) => event.preventDefault()}
        onEscapeKeyDown={(event) => {
          if (isPending) event.preventDefault()
        }}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <form
          noValidate
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            submit()
          }}
        >
          {isSeries ? (
            <DialogStep
              step={isReviewing ? 2 : 1}
              total={2}
              title={t(
                isReviewing ? "terms.batch.seriesStepReview" : "terms.batch.seriesStepTerms",
              )}
            />
          ) : null}
          {isReviewing ? (
            <div className="flex flex-col gap-2 rounded-lg bg-wash p-4">
              <div>
                <p className="font-semibold">{t("terms.batch.seriesReview", { count })}</p>
                <p className="text-sm text-muted-foreground">
                  {[
                    name.trim() && t("terms.batch.seriesName", { name: name.trim() }),
                    t("terms.batch.seriesPrice", { price: formatTermPrice(priceCzk) }),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              <ul className="flex max-h-80 flex-col gap-1 overflow-y-auto text-sm">
                {seriesPeriods.map((dates) => (
                  <li key={dates.startsOn}>{termDates(dates)}</li>
                ))}
              </ul>
            </div>
          ) : (
            <>
              {isPriceChange ? (
                <DialogDescription id={`${id}-description`}>
                  {t("terms.batch.selectedTerms", { count: action.termIds.length })}
                </DialogDescription>
              ) : (
                <>
                  <div className="flex flex-col gap-2">
                    <Label
                      id={`${id}-period-label`}
                      htmlFor={`${id}-period`}
                    >
                      {t(isSeries ? "terms.batch.firstPeriod" : "terms.form.rangeLabel")}
                    </Label>
                    <Popover
                      open={isCalendarOpen}
                      onOpenChange={setCalendarOpen}
                    >
                      <PopoverTrigger asChild>
                        <Button
                          id={`${id}-period`}
                          type="button"
                          variant="outline"
                          size="lg"
                          disabled={isPending}
                          className="justify-between font-normal"
                          aria-labelledby={`${id}-period-label ${id}-period-value`}
                          aria-invalid={hasPeriodError}
                          aria-describedby={hasPeriodError ? `${id}-period-error` : undefined}
                        >
                          <span id={`${id}-period-value`}>
                            {period.startsOn
                              ? termDates({ ...period, endsOn: period.endsOn || period.startsOn })
                              : t("terms.batch.selectPeriod")}
                          </span>
                          <CalendarDays
                            aria-hidden
                            className="text-muted-foreground"
                          />
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent
                        className="w-auto max-w-[calc(100vw-2rem)] p-3"
                        align="start"
                      >
                        <TermRangeCalendar
                          {...period}
                          onChange={(startsOn, endsOn) => {
                            setPeriod({ startsOn, endsOn })
                            if (endsOn) setCalendarOpen(false)
                          }}
                        />
                      </PopoverContent>
                    </Popover>
                    {hasPeriodError ? (
                      <FieldError id={`${id}-period-error`}>
                        {t("terms.form.fieldRequired")}
                      </FieldError>
                    ) : null}
                  </div>
                  {isSeries ? (
                    <>
                      <div className="flex flex-col gap-2">
                        <Label htmlFor={`${id}-count`}>{t("terms.batch.seriesCount")}</Label>
                        <div className="relative">
                          <Input
                            id={`${id}-count`}
                            type="text"
                            inputMode="numeric"
                            required
                            value={countText}
                            disabled={isPending}
                            onChange={(event) => setCountText(event.target.value)}
                            aria-invalid={hasCountError}
                            aria-describedby={`${id}-count-hint`}
                            className="pr-22"
                          />
                          <div className="absolute inset-y-0 right-1 flex items-center gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              disabled={isPending || !isValidCount || count === 1}
                              aria-label={t("terms.batch.decreaseCount")}
                              onClick={() => setCountText(String(count - 1))}
                            >
                              <Minus aria-hidden />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-sm"
                              disabled={isPending || !isValidCount || count === MAX_SERIES_COUNT}
                              aria-label={t("terms.batch.increaseCount")}
                              onClick={() => setCountText(String(count + 1))}
                            >
                              <Plus aria-hidden />
                            </Button>
                          </div>
                        </div>
                        {hasCountError ? (
                          <FieldError id={`${id}-count-hint`}>
                            {t("terms.batch.invalidCount")}
                          </FieldError>
                        ) : (
                          <p
                            id={`${id}-count-hint`}
                            className="text-sm text-muted-foreground"
                          >
                            {t("terms.batch.countHelp")}
                          </p>
                        )}
                      </div>
                    </>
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
                  <FieldError id={`${id}-price-error`}>{t("terms.form.priceRequired")}</FieldError>
                ) : null}
              </div>
              {source ? (
                <CheckboxRow
                  id={`${id}-extra-beds`}
                  label={t("terms.batch.includeExtraBeds")}
                  checked={shouldIncludeExtraBeds}
                  onCheckedChange={(checked) => setIncludeExtraBeds(checked === true)}
                  disabled={isPending}
                />
              ) : null}
            </>
          )}
          {mutation.isError ? (
            <Alert variant="destructive">
              <CircleAlert />
              <AlertDescription>{mutation.error.message}</AlertDescription>
            </Alert>
          ) : null}
          <DialogFooter>
            <Button
              type="button"
              size="lg"
              variant="outline"
              disabled={isPending}
              onClick={() => {
                if (isReviewing) {
                  mutation.reset()
                  setSubmitted(false)
                  setReviewing(false)
                } else {
                  onClose()
                }
              }}
            >
              {isSeries
                ? t(isReviewing ? "common:dialogStep.back" : "common:dialogStep.cancel")
                : t("terms.form.close")}
            </Button>
            <PendingButton
              type="submit"
              size="lg"
              isPending={isPending}
            >
              {isPending
                ? t("terms.form.saving")
                : isSeries && !isReviewing
                  ? t("common:dialogStep.next")
                  : submitLabel}
            </PendingButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function FieldError({ id, children }: { id: string; children: string }) {
  return (
    <p
      id={id}
      role="alert"
      className="text-sm text-destructive"
    >
      {children}
    </p>
  )
}
