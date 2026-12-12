import { CalendarDays } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { termDates } from "@/lib/term-label"

import { TermRangeCalendar } from "@/features/events/components/TermRangeCalendar"

import { BatchTermFieldError } from "./BatchTermFieldError"
import type { BatchTermState } from "./useBatchTermDialog"

export function BatchTermPeriodField({ id, state }: { id: string; state: BatchTermState }) {
  const { t } = useTranslation("events")
  const {
    period,
    setPeriod,
    isCalendarOpen,
    setCalendarOpen,
    isSeries,
    isPending,
    hasPeriodError,
  } = state
  return (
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
        <BatchTermFieldError id={`${id}-period-error`}>
          {t("terms.form.fieldRequired")}
        </BatchTermFieldError>
      ) : null}
    </div>
  )
}
