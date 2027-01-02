import { useTranslation } from "react-i18next"

import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { termLine, termName, termTitle } from "@/lib/term-label"

import type { ParticipantChangeOptions } from "@/features/participant/api/applications"

const visibleName = (term: ParticipantChangeOptions["terms"][number]) =>
  termName(term)?.replace(/\s+/g, " ") ?? null

/** Cancel the whole application or one of its terms. */
export function CancelScopeField({
  value,
  active,
  isDisabled,
  onChange,
}: {
  value: string | undefined
  active: ParticipantChangeOptions["terms"]
  isDisabled: boolean
  onChange: (value: string) => void
}) {
  const { t } = useTranslation("participant")
  if (active.length === 0 || value === undefined) return null
  const nameCounts = new Map<string | null, number>()
  for (const term of active) {
    const name = visibleName(term)
    nameCounts.set(name, (nameCounts.get(name) ?? 0) + 1)
  }

  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor="cancel-scope">{t("change.cancelScope")}</Label>
      <Select
        value={value}
        disabled={isDisabled}
        onValueChange={onChange}
      >
        <SelectTrigger
          id="cancel-scope"
          className="min-h-control text-left whitespace-normal *:data-[slot=select-value]:line-clamp-none *:data-[slot=select-value]:wrap-anywhere"
        >
          <SelectValue placeholder={t("change.cancelScopeHint")} />
        </SelectTrigger>
        <SelectContent position="popper">
          {active.length > 1 ? <SelectItem value="all">{t("change.allTerms")}</SelectItem> : null}
          {active.map((term) => (
            <SelectItem
              key={term.id}
              value={term.id}
              className="wrap-anywhere"
            >
              {t("change.onlyTerm", {
                term: nameCounts.get(visibleName(term)) === 1 ? termTitle(term) : termLine(term),
              })}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
