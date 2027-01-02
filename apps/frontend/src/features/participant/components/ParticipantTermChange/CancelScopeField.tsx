import { useTranslation } from "react-i18next"

import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { termTitle } from "@/lib/term-label"

import type { ParticipantChangeOptions } from "@/features/participant/api/applications"

/** Cancel the whole application or one of its terms. */
export function CancelScopeField({
  value,
  active,
  onChange,
}: {
  value: string
  active: ParticipantChangeOptions["terms"]
  onChange: (value: string) => void
}) {
  const { t } = useTranslation("participant")
  if (active.length <= 1) return null

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor="cancel-scope">{t("change.cancelScope")}</Label>
      <Select
        value={value}
        onValueChange={onChange}
      >
        <SelectTrigger
          id="cancel-scope"
          className="min-h-control text-left whitespace-normal *:data-[slot=select-value]:line-clamp-none *:data-[slot=select-value]:wrap-anywhere"
        >
          <SelectValue placeholder={t("change.cancelScopeHint")} />
        </SelectTrigger>
        <SelectContent position="popper">
          <SelectItem value="all">{t("change.allTerms")}</SelectItem>
          {active.map((term) => (
            <SelectItem
              key={term.id}
              value={term.id}
              className="wrap-anywhere"
            >
              {t("change.onlyTerm", { term: termTitle(term) })}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
