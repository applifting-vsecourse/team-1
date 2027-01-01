import { useId } from "react"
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

import type { TermChangeOption } from "@/features/event-overview/api/termChange"

export function TermAddSelect({
  candidates,
  value,
  isPending,
  onSelect,
}: {
  candidates: TermChangeOption[]
  value: string
  isPending: boolean
  onSelect: (id: string) => void
}) {
  const { t } = useTranslation("eventOverview")
  const selectId = useId()
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={selectId}>{t("termChange.add.term")}</Label>
      <Select
        value={value}
        required
        disabled={isPending}
        onValueChange={onSelect}
      >
        <SelectTrigger id={selectId}>
          <SelectValue placeholder={t("termChange.pick")} />
        </SelectTrigger>
        <SelectContent>
          {candidates.map((candidate) => (
            <SelectItem
              key={candidate.id}
              value={candidate.id}
            >
              {termLine(candidate)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
