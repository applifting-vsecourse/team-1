import { useTranslation } from "react-i18next"

import { ToolbarSelectTrigger } from "@/components/molecules/ToolbarSelectTrigger"
import { Select, SelectContent, SelectItem } from "@/components/ui/select"

type KitchenGroupingSelectProps = {
  value: string
  onChange: (grouping: string) => void
}

export function KitchenGroupingSelect({ value, onChange }: KitchenGroupingSelectProps) {
  const { t } = useTranslation("meals")

  return (
    <Select
      value={value}
      onValueChange={onChange}
    >
      <ToolbarSelectTrigger
        label={t("kitchen.groupBy")}
        className="print:hidden"
      />
      <SelectContent>
        <SelectItem value="participant">{t("kitchen.byParticipant")}</SelectItem>
        <SelectItem value="category">{t("kitchen.bySection")}</SelectItem>
      </SelectContent>
    </Select>
  )
}
