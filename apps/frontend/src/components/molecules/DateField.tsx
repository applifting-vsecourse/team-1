import { useLayoutEffect, useRef, useState, type ComponentProps, type ReactNode } from "react"
import { Calendar as CalendarIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import { DateCalendar } from "@/components/atoms/DateCalendar"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { currentLanguage } from "@/i18n"
import {
  formatDateInput,
  formatDateTimeInput,
  isIsoDate,
  isIsoDateTime,
  isoToLocalDate,
  localDateToIso,
  parseDateInput,
  parseDateTimeInput,
  parseTimeInput,
  splitDateTime,
} from "@/lib/date-input"
import { cn } from "@/lib/utils"

/** Space between the field and the calendar, and between the calendar and the screen edge. */
const CALENDAR_GAP = 4
const SCREEN_EDGE = 8

/** Years offered by the calendar when the field has no `min` / `max`. */
const DEFAULT_YEAR_SPAN = 20

type DateFieldProps = Omit<
  ComponentProps<"input">,
  "value" | "defaultValue" | "onChange" | "type" | "min" | "max"
> & {
  /** `yyyy-MM-dd`, or `""`. While the typed text is not a day, the typed text itself. */
  value: string
  onChange: (value: string) => void
  /** Earliest / latest day that can be picked, `yyyy-MM-dd`. */
  min?: string
  max?: string
  /** Term days shown for context beyond the last selectable payment day. */
  unavailablePeriod?: { startsOn: string; endsOn: string }
  /** The day marked as today, `yyyy-MM-dd`; by default the one of the browser's time zone. */
  today?: string
  /** Replaces the texts under the calendar grid. */
  footer?: ReactNode
  /**
   * Also asks for a time of day: the value is `yyyy-MM-ddTHH:mm` and the calendar gets a time
   * field. Off by default — a day-only field looks and works as before.
   */
  hasTime?: boolean
  /** The day the calendar opens on while nothing is picked, `yyyy-MM-dd` (e.g. the start of a term). */
  openOn?: string
  /**
   * For little room, such as a dialog: a smaller calendar that always opens under the field. Where
   * it does not fit there, it moves up over the field just enough to be seen whole.
   */
  isCompact?: boolean
}

/** The time a day gets when it is picked in the calendar before any time was given. */
const DEFAULT_TIME = "08:00"

const toDisplay = (value: string, language: "cs" | "en", hasTime: boolean) => {
  if (hasTime) return isIsoDateTime(value) ? formatDateTimeInput(value, language) : value
  return isIsoDate(value) ? formatDateInput(value, language) : value
}

/**
 * A date as text with a calendar behind an icon. The format follows the app
 * language (cs `D. M. RRRR`, en `DD/MM/YYYY`), not the browser's; the value
 * given to the form stays `yyyy-MM-dd`. Typed text that is not a day is passed
 * on as it is, so the form can show an error and the text stays in the field.
 * Built to sit in a `FormControl`: the rest of the props go to the input.
 */
// Figma (Design system): DS / Date field · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=26740-15028
export function DateField({
  value,
  onChange,
  min,
  max,
  today: givenToday,
  hasTime = false,
  openOn,
  unavailablePeriod,
  footer,
  isCompact = false,
  onBlur,
  className,
  ...inputProps
}: DateFieldProps) {
  const { t } = useTranslation("common")
  const language = currentLanguage()
  const isCompactDateTime = isCompact && hasTime
  const [isOpen, setIsOpen] = useState(false)
  const parse = hasTime ? parseDateTimeInput : parseDateInput
  const show = (iso: string) =>
    hasTime ? formatDateTimeInput(iso, language) : formatDateInput(iso, language)
  const [text, setText] = useState(() => toDisplay(value, language, hasTime))
  const [timeText, setTimeText] = useState("")
  const [seen, setSeen] = useState({ value, language })

  // The form changed the value (reset, other language): show it, unless it is
  // what was just typed.
  if (seen.value !== value || seen.language !== language) {
    setSeen({ value, language })
    if (seen.language !== language || (parse(text) ?? text) !== value) {
      setText(toDisplay(value, language, hasTime))
    }
  }

  const { date: day, time } = hasTime ? splitDateTime(value) : { date: value, time: "" }
  const selected = isoToLocalDate(day)
  const minDate = min ? isoToLocalDate(min) : undefined
  const from = unavailablePeriod && isoToLocalDate(unavailablePeriod.startsOn)
  const to = unavailablePeriod && isoToLocalDate(unavailablePeriod.endsOn)
  const period = from && to && from <= to ? { from, to } : undefined
  const maxDate = max ? isoToLocalDate(max) : undefined
  const today = isoToLocalDate(givenToday ?? "") ?? new Date()
  const thisYear = today.getFullYear()
  const firstYear = Math.min(
    minDate?.getFullYear() ?? thisYear - DEFAULT_YEAR_SPAN,
    selected?.getFullYear() ?? thisYear,
  )
  const lastYear = Math.max(
    maxDate?.getFullYear() ?? thisYear + DEFAULT_YEAR_SPAN,
    selected?.getFullYear() ?? thisYear,
  )
  const preferredMonth = selected ?? (openOn ? isoToLocalDate(openOn) : undefined) ?? today
  const lastVisible = period?.to ?? maxDate
  const opensOn =
    lastVisible && preferredMonth > lastVisible
      ? lastVisible
      : minDate && preferredMonth < minDate
        ? minDate
        : preferredMonth

  const [month, setMonth] = useState(opensOn)
  const anchor = useRef<HTMLDivElement>(null)
  const [calendar, setCalendar] = useState<HTMLDivElement | null>(null)
  const [lift, setLift] = useState(0)

  // The height of the calendar changes with the number of weeks in the month.
  useLayoutEffect(() => {
    if (!isCompact || !calendar) return
    const place = () => {
      if (!anchor.current) return
      const top = anchor.current.getBoundingClientRect().bottom + CALENDAR_GAP
      const borderHeight = calendar.offsetHeight - calendar.clientHeight
      const overflow = top + calendar.scrollHeight + borderHeight + SCREEN_EDGE - window.innerHeight
      // Never so far up that its top leaves the screen.
      setLift(Math.max(0, Math.min(Math.ceil(overflow), top - SCREEN_EDGE)))
    }
    place()
    const observer = new ResizeObserver(place)
    observer.observe(calendar)
    for (const child of calendar.children) observer.observe(child)
    window.addEventListener("resize", place)
    return () => {
      observer.disconnect()
      window.removeEventListener("resize", place)
    }
  }, [isCompact, calendar])

  const handleTyped = (typed: string) => {
    setText(typed)
    onChange(parse(typed) ?? typed.trim())
  }

  return (
    <Popover
      open={isOpen}
      onOpenChange={(isNext) => {
        setIsOpen(isNext)
        if (isNext) {
          setTimeText(time)
          setMonth(opensOn)
        }
      }}
    >
      <PopoverAnchor asChild>
        <div
          ref={anchor}
          className="relative"
        >
          <Input
            type="text"
            inputMode="numeric"
            autoComplete="off"
            placeholder={t(hasTime ? "dateField.placeholderTime" : "dateField.placeholder")}
            className={cn("pr-12", className)}
            {...inputProps}
            value={text}
            onChange={(event) => handleTyped(event.target.value)}
            onBlur={(event) => {
              const iso = parse(text)
              if (iso) setText(show(iso))
              onBlur?.(event)
            }}
          />
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon-lg"
              disabled={inputProps.disabled}
              aria-label={t("dateField.openCalendar")}
              className="absolute top-1/2 right-1 -translate-y-1/2 text-muted-foreground"
            >
              <CalendarIcon className="size-5" />
            </Button>
          </PopoverTrigger>
        </div>
      </PopoverAnchor>
      <PopoverContent
        ref={setCalendar}
        align={isCompactDateTime ? "end" : "start"}
        sideOffset={CALENDAR_GAP - lift}
        collisionPadding={SCREEN_EDGE}
        className={cn(
          "max-w-[calc(100vw-1rem)] p-0",
          isCompactDateTime ? "w-72 bg-card" : "w-auto rounded-2xl border-0",
        )}
      >
        <DateCalendar
          isCompact={isCompact}
          className={isCompactDateTime ? "w-full gap-1 border-0 bg-transparent p-2" : undefined}
          mode="single"
          required
          selected={selected}
          onSelect={(date) => {
            const iso = localDateToIso(date)
            if (!hasTime) {
              setText(formatDateInput(iso, language))
              onChange(iso)
              setIsOpen(false)
              return
            }
            // The time stays while the day changes; a first pick brings the default time.
            const picked = `${iso}T${time || DEFAULT_TIME}`
            setTimeText(time || DEFAULT_TIME)
            setText(show(picked))
            onChange(picked)
          }}
          month={month}
          onMonthChange={setMonth}
          startMonth={minDate ?? new Date(firstYear, 0, 1)}
          endMonth={lastVisible ?? new Date(lastYear, 11, 1)}
          unavailablePeriod={period}
          footer={footer}
          min={minDate}
          max={maxDate}
          today={today}
        />
        {hasTime ? (
          <div
            className={cn("flex items-end border-t", isCompactDateTime ? "gap-2 p-2" : "gap-3 p-3")}
          >
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
              <Label htmlFor={`${inputProps.id ?? "date"}-time`}>{t("dateField.time")}</Label>
              <Input
                id={`${inputProps.id ?? "date"}-time`}
                type="text"
                inputMode="numeric"
                autoComplete="off"
                placeholder={t("dateField.timePlaceholder")}
                disabled={!selected}
                value={timeText}
                onChange={(event) => {
                  setTimeText(event.target.value)
                  const parsed = parseTimeInput(event.target.value)
                  if (!selected) return
                  // A time that is not one goes on as text, so the form rejects it instead of
                  // keeping the last valid value the user no longer sees.
                  const next = `${day}T${parsed ?? event.target.value.trim()}`
                  setText(
                    parsed
                      ? show(next)
                      : `${formatDateInput(day, language)} ${event.target.value.trim()}`,
                  )
                  onChange(next)
                }}
                onBlur={() => {
                  const parsed = parseTimeInput(timeText)
                  if (parsed) setTimeText(parsed)
                }}
              />
            </div>
            <Button
              type="button"
              disabled={parseTimeInput(timeText) === null}
              onClick={() => setIsOpen(false)}
            >
              {t("dateField.done")}
            </Button>
          </div>
        ) : null}
      </PopoverContent>
    </Popover>
  )
}
