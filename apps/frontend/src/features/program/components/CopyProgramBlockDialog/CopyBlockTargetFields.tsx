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
import { formatDay } from "@/features/program/lib/days"

export function CopyBlockTargetFields({
  terms,
  termId,
  days,
  date,
  isDisabled,
  onTermChange,
  onDateChange,
}: {
  terms: TermProgram[]
  termId: string
  days: string[]
  date: string
  isDisabled: boolean
  onTermChange: (termId: string) => void
  onDateChange: (date: string) => void
}) {
  const { t } = useTranslation("program")
  return (
    <div className="grid gap-4">
      <div className="grid min-w-0 gap-2">
        <Label htmlFor="block-copy-term">{t("copy.target")}</Label>
        <Select
          value={termId}
          disabled={isDisabled}
          onValueChange={onTermChange}
        >
          <SelectTrigger
            id="block-copy-term"
            className="w-full"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {terms.map((item) => (
              <SelectItem
                key={item.termId}
                value={item.termId}
              >
                {termDatesLine({ ...item, name: item.termName })}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="grid min-w-0 gap-2">
        <Label htmlFor="block-copy-day">{t("blockCopy.day")}</Label>
        <Select
          value={date}
          disabled={isDisabled}
          onValueChange={onDateChange}
        >
          <SelectTrigger
            id="block-copy-day"
            className="w-full"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {days.map((day) => (
              <SelectItem
                key={day}
                value={day}
              >
                {formatDay(day, "short")}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  )
}
