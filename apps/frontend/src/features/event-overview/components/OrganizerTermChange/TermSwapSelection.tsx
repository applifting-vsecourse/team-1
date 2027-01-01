import { useId } from "react"
import { ArrowRight } from "lucide-react"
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

import type {
  AddedTerm,
  TermChangeOption,
  TermChangePreview,
} from "@/features/event-overview/api/termChange"
import type { TermStatusDetail } from "@/features/event-overview/api/termStatus"

/** From the original term to the new one, with the beds free in the new one. */
export function TermSwapSelection({
  original,
  candidates,
  nextId,
  added,
  gender,
  isPending,
  onSelect,
}: {
  original: TermStatusDetail
  candidates: TermChangeOption[]
  nextId: string
  added: AddedTerm | undefined
  gender: TermChangePreview["gender"] | undefined
  isPending: boolean
  onSelect: (id: string) => void
}) {
  const { t } = useTranslation("eventOverview")
  const selectId = useId()
  return (
    <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium">{t("termChange.original")}</p>
        <p className="flex min-h-control items-center rounded-md bg-muted px-4 py-2">
          {termLine(original)}
        </p>
      </div>
      <ArrowRight
        aria-hidden
        className="ml-4 size-5 rotate-90 text-muted-foreground sm:mt-10 sm:ml-0 sm:rotate-0"
      />
      <div className="flex min-w-0 flex-col gap-2">
        <Label htmlFor={selectId}>{t("termChange.next")} *</Label>
        <Select
          value={nextId}
          required
          disabled={isPending}
          onValueChange={onSelect}
        >
          <SelectTrigger
            id={selectId}
            className="w-full"
          >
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
        {added && gender ? (
          <p className="text-sm text-muted-foreground">
            {t(`termChange.impact.availableBeds.${gender}`, {
              free: Math.max(0, added.genderFree),
              capacity: added.genderCapacity,
            })}
          </p>
        ) : null}
      </div>
    </div>
  )
}
