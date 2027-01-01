import { useTranslation } from "react-i18next"

import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { termLine } from "@/lib/term-label"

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
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor="cancel-scope">{t("change.cancelScope")}</Label>
      <Select
        value={value}
        onValueChange={onChange}
      >
        <SelectTrigger
          id="cancel-scope"
          className="w-full"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent position="popper">
          <SelectItem value="all">{t("change.allTerms", { count: active.length })}</SelectItem>
          {active.map((term) => (
            <SelectItem
              key={term.id}
              value={term.id}
            >
              {t("change.onlyTerm", { term: termLine(term) })}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
