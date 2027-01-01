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

import type { ListedCostItem } from "@/features/economics/api/costs"

import { NO_ITEM } from "./constants"

export function ExpenseItemSelect({
  options,
  value,
  onChange,
}: {
  options: Pick<ListedCostItem, "id" | "name">[]
  value: string
  onChange: (itemId: string) => void
}) {
  const { t } = useTranslation("economics")
  const id = useId()
  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{t("expense.itemLabel")}</Label>
      <Select
        value={value}
        onValueChange={onChange}
        required
      >
        <SelectTrigger
          id={id}
          className="w-full"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={NO_ITEM}>{t("expense.noItem")}</SelectItem>
          {options.map((option) => (
            <SelectItem
              key={option.id}
              value={option.id}
            >
              {option.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
