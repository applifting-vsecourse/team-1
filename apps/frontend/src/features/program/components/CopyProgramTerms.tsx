import { ArrowDown } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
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
import { daysOfTerm } from "@/features/program/lib/days"

const termLabel = (term: TermProgram) => termDatesLine({ ...term, name: term.termName })

// Figma: Odkud a kam · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28351-292249
// Mobil · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28351-292446
export function CopyProgramTerms({
  candidates,
  source,
  target,
  isDisabled,
  onSourceChange,
}: {
  candidates: TermProgram[]
  source: TermProgram | undefined
  target: TermProgram
  isDisabled: boolean
  onSourceChange: (id: string) => void
}) {
  const { t } = useTranslation("program")
  const counts = (term: TermProgram) =>
    t("copy.termCounts", { blocks: term.blocks.length, days: daysOfTerm(term).length })

  if (candidates.length === 0) {
    return (
      <Alert>
        <AlertTitle>{t("copy.noSourceTitle")}</AlertTitle>
        <AlertDescription>{t("copy.noSourceBody")}</AlertDescription>
      </Alert>
    )
  }

  return (
    <div className="grid gap-3">
      <div className="grid min-w-0 gap-2">
        <Label htmlFor="copy-program-source">{t("copy.source")}</Label>
        <Select
          value={source?.termId ?? ""}
          disabled={isDisabled}
          onValueChange={onSourceChange}
        >
          <SelectTrigger
            id="copy-program-source"
            aria-describedby={
              source ? "copy-program-source-counts copy-program-day-rule" : "copy-program-day-rule"
            }
            className="w-full min-w-0 bg-card"
          >
            <SelectValue placeholder={t("copy.sourcePlaceholder")} />
          </SelectTrigger>
          <SelectContent>
            {candidates.map((item) => (
              <SelectItem
                key={item.termId}
                value={item.termId}
              >
                {termLabel(item)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {source ? (
          <p
            id="copy-program-source-counts"
            className="text-sm text-muted-foreground"
          >
            {counts(source)}
          </p>
        ) : null}
      </div>
      <p
        id="copy-program-day-rule"
        className="flex items-start gap-2 pl-3 text-sm text-muted-foreground"
      >
        <ArrowDown
          aria-hidden
          className="size-5 shrink-0"
        />
        {t("copy.dayRule")}
      </p>
      <div className="grid gap-2">
        <p className="text-sm font-medium">{t("copy.target")}</p>
        <div className="grid gap-0.5 rounded-control bg-wash px-4 py-3">
          <p className="font-semibold">{termLabel(target)}</p>
          <p className="text-sm text-muted-foreground">{counts(target)}</p>
        </div>
      </div>
    </div>
  )
}
