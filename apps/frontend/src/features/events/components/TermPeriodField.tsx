import { useState } from "react"
import { CalendarDays } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { termDates } from "@/lib/term-label"

import { BatchTermFieldError } from "@/features/events/components/BatchTermDialog/BatchTermFieldError"
import { TermRangeCalendar } from "@/features/events/components/TermRangeCalendar"

type Period = { startsOn: string; endsOn: string }

export function TermPeriodField({
  id,
  label,
  period,
  onChange,
  isPending,
  error,
}: {
  id: string
  label: string
  period: Period
  onChange: (period: Period) => void
  isPending: boolean
  error?: string
}) {
  const { t } = useTranslation("events")
  const [isCalendarOpen, setCalendarOpen] = useState(false)
  return (
    <div className="flex flex-col gap-2">
      <Label
        id={`${id}-period-label`}
        htmlFor={`${id}-period`}
      >
        {label}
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
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `${id}-period-error` : undefined}
          >
            <span id={`${id}-period-value`}>
              {period.startsOn && period.endsOn ? termDates(period) : t("terms.batch.selectPeriod")}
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
              onChange({ startsOn, endsOn })
              if (endsOn) setCalendarOpen(false)
            }}
          />
        </PopoverContent>
      </Popover>
      {error ? <BatchTermFieldError id={`${id}-period-error`}>{error}</BatchTermFieldError> : null}
    </div>
  )
}
