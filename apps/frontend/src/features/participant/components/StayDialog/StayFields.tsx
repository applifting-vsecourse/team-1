import { useTranslation } from "react-i18next"

import { DateField } from "@/components/molecules/DateField"
import { TimeSelect } from "@/components/molecules/TimeSelect"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"

import type { StayTerm } from "@/features/participant/lib/stay"

export function StayFields({
  id,
  legend,
  date,
  time,
  error,
  term,
  removeLabel,
  onRemove,
  onDate,
  onTime,
}: {
  id: string
  legend: string
  date: string
  time: string
  error?: string
  term: StayTerm
  removeLabel: string
  onRemove: () => void
  onDate: (value: string) => void
  onTime: (value: string) => void
}) {
  const { t } = useTranslation("participant")
  const hasValue = date.trim() !== "" || time.trim() !== ""
  return (
    <div
      role="group"
      aria-labelledby={`${id}-legend`}
      className="flex flex-col gap-2"
    >
      <div className="flex items-center justify-between gap-2 pb-2">
        <span
          id={`${id}-legend`}
          className="font-semibold"
        >
          {legend}
        </span>
        {hasValue ? (
          <Button
            type="button"
            variant="link"
            size="sm"
            className="h-auto p-0"
            onClick={onRemove}
          >
            {removeLabel}
          </Button>
        ) : null}
      </div>
      <div className="grid grid-cols-2 gap-2 sm:gap-3">
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${id}-date`}>{t("stay.dateLabel")}</Label>
          <DateField
            id={`${id}-date`}
            value={date}
            onChange={onDate}
            min={term.startsOn}
            max={term.endsOn}
            openOn={term.startsOn}
            className="pr-10 pl-2 sm:pr-12 sm:pl-3"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-error` : undefined}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${id}-time`}>{t("stay.timeLabel")}</Label>
          <TimeSelect
            id={`${id}-time`}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            placeholder={t("stay.timePlaceholder")}
            suggestionLabel={t("stay.pickTime")}
            className="pr-10 pl-2 sm:pr-12 sm:pl-3"
            value={time}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-error` : undefined}
            onChange={onTime}
          />
        </div>
      </div>
      {error ? (
        <p
          id={`${id}-error`}
          role="alert"
          className="text-xs font-medium text-destructive"
        >
          {error}
        </p>
      ) : null}
    </div>
  )
}
