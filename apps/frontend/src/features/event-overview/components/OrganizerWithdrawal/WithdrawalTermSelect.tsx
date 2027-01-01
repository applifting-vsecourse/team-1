import { useTranslation } from "react-i18next"

import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { termDates } from "@/lib/term-label"

import type { TermStatusDetail } from "@/features/event-overview/api/termStatus"

export function WithdrawalTermSelect({
  terms,
  value,
  onChange,
}: {
  terms: TermStatusDetail[]
  value: string
  onChange: (termId: string) => void
}) {
  const { t } = useTranslation("eventOverview")
  return (
    <div className="flex flex-col gap-2">
      <Label>{t("withdrawal.scope")}</Label>
      <Select
        value={value}
        onValueChange={onChange}
      >
        <SelectTrigger className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent position="popper">
          {terms.map((term) => (
            <SelectItem
              key={term.termId}
              value={term.termId}
            >
              {t("withdrawal.oneTerm", { term: termDates(term) })}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
