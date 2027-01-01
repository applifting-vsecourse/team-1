import { useRef } from "react"
import { useTranslation } from "react-i18next"

import { ToolbarSelectTrigger } from "@/components/molecules/ToolbarSelectTrigger"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem } from "@/components/ui/select"

import type { CostOverview } from "@/features/economics/api/costs"
import { ALL_CATEGORIES } from "@/features/economics/hooks/useCategoryFilter"

export function CostCategoryFilter({
  categories,
  selectedId,
  onChange,
}: {
  categories: CostOverview["categories"]
  selectedId?: string
  onChange: (categoryId: string) => void
}) {
  const { t } = useTranslation(["economics", "common"])
  const trigger = useRef<HTMLButtonElement>(null)
  return (
    <div className="flex flex-col items-start gap-2 lg:flex-row lg:items-center lg:gap-3">
      <Select
        value={selectedId ?? ALL_CATEGORIES}
        onValueChange={onChange}
      >
        <ToolbarSelectTrigger
          ref={trigger}
          label={t("categoryFilter.label")}
          isAll={!selectedId}
        />
        <SelectContent>
          <SelectItem value={ALL_CATEGORIES}>{t("toolbarSelect.all", { ns: "common" })}</SelectItem>
          {categories.map((category) => (
            <SelectItem
              key={category.id}
              value={category.id}
            >
              {category.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {selectedId ? (
        <Button
          variant="ghost"
          size="sm"
          className="h-9 font-semibold"
          onClick={() => {
            onChange(ALL_CATEGORIES)
            trigger.current?.focus()
          }}
        >
          {t("categoryFilter.clear")}
        </Button>
      ) : null}
    </div>
  )
}
