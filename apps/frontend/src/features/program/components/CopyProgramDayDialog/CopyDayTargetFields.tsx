import { useTranslation } from "react-i18next"

import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { termDatesLine } from "@/lib/term-label"

import type { TermProgram } from "@/features/program/api/program"

import { shortDate } from "./lib/short-date"

export function CopyDayTargetFields({
  targets,
  termId,
  days,
  day,
  isDisabled,
  onTermChange,
  onDayChange,
}: {
  targets: TermProgram[]
  termId: string
  days: string[]
  day: string
  isDisabled: boolean
  onTermChange: (termId: string) => void
  onDayChange: (day: string) => void
}) {
  const { t } = useTranslation("program")
  return (
    <>
      <div className="flex min-w-0 flex-col gap-2">
        <Label htmlFor="copy-day-term">{t("copy.target")}</Label>
        <Select
          disabled={isDisabled}
          value={termId}
          onValueChange={onTermChange}
        >
          <SelectTrigger
            id="copy-day-term"
            className="w-full bg-card"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {targets.map((term) => (
              <SelectItem
                key={term.termId}
                value={term.termId}
              >
                {termDatesLine({ ...term, name: term.termName })}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="flex min-w-0 flex-col gap-2">
        <Label htmlFor="copy-day-date">{t("copyDay.targetDay")}</Label>
        <Select
          disabled={isDisabled}
          value={day}
          onValueChange={onDayChange}
        >
          <SelectTrigger
            id="copy-day-date"
            className="w-full bg-card"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {days.map((date) => (
              <SelectItem
                key={date}
                value={date}
              >
                {shortDate(date)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </>
  )
}
