import { useTranslation } from "react-i18next"

import { ToolbarSelectTrigger } from "@/components/molecules/ToolbarSelectTrigger"
import { Select, SelectContent, SelectItem } from "@/components/ui/select"
import { termDatesLine } from "@/lib/term-label"

import type { KitchenTerm } from "@/features/meals/api/meals"

type KitchenTermSelectProps = {
  terms: KitchenTerm[]
  value: string
  onChange: (termId: string) => void
}

export function KitchenTermSelect({ terms, value, onChange }: KitchenTermSelectProps) {
  const { t } = useTranslation("meals")

  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center print:hidden">
      <Select
        value={value}
        onValueChange={onChange}
      >
        <ToolbarSelectTrigger label={t("kitchen.termLabel")} />
        <SelectContent>
          {terms.map((entry) => (
            <SelectItem
              key={entry.termId}
              value={entry.termId}
            >
              {termDatesLine(entry)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
