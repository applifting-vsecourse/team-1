import { useTranslation } from "react-i18next"

import { DetailItem } from "@/components/molecules/DetailItem"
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

type Term = ParticipantChangeOptions["terms"][number]

/** Which term leaves and which one joins. */
export function ReplaceTermFields({
  replaceable,
  available,
  source,
  target,
  isDisabled,
  onSourceChange,
  onTargetChange,
}: {
  replaceable: Term[]
  available: Term[]
  source: Term | undefined
  target: Term | undefined
  isDisabled: boolean
  onSourceChange: (termId: string) => void
  onTargetChange: (termId: string) => void
}) {
  const { t } = useTranslation("participant")
  return (
    <>
      {replaceable.length > 1 ? (
        <div className="flex flex-col gap-2">
          <Label htmlFor="source-term">{t("change.sourceTerm")}</Label>
          <Select
            value={source?.id}
            disabled={isDisabled}
            onValueChange={onSourceChange}
          >
            <SelectTrigger
              id="source-term"
              className="w-full"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper">
              {replaceable.map((term) => (
                <SelectItem
                  key={term.id}
                  value={term.id}
                >
                  {termLine(term)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ) : source ? (
        <DetailItem label={t("change.sourceTerm")}>{termLine(source)}</DetailItem>
      ) : null}
      <div className="flex flex-col gap-2">
        <Label htmlFor="target-term">{t("change.targetTerm")}</Label>
        <Select
          value={source ? (target?.id ?? "") : ""}
          onValueChange={onTargetChange}
          disabled={isDisabled || !source || available.length === 0}
        >
          <SelectTrigger
            id="target-term"
            className="w-full"
          >
            <SelectValue placeholder={t("change.noAvailableTerms")} />
          </SelectTrigger>
          <SelectContent position="popper">
            {available.map((term) => (
              <SelectItem
                key={term.id}
                value={term.id}
              >
                {termLine(term)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </>
  )
}
