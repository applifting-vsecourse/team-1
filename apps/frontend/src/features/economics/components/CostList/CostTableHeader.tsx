import { useTranslation } from "react-i18next"

import { TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { cn } from "@/lib/utils"

import { amountCell } from "@/features/economics/components/CostRowParts/costRow"

export function CostTableHeader() {
  const { t } = useTranslation("economics")
  return (
    <TableHeader className="text-xs [&_tr]:border-b-2">
      <TableRow className="hover:bg-card">
        <TableHead className="pr-2 pl-4 font-semibold">{t("columns.item")}</TableHead>
        <TableHead className="w-36 px-2 font-semibold @4xl:w-41.5">
          {t("columns.calculation")}
        </TableHead>
        <TableHead className={cn(amountCell, "w-30 font-semibold @4xl:w-31.5")}>
          {t("columns.plan")}
        </TableHead>
        <TableHead className={cn(amountCell, "w-32 font-semibold @4xl:w-41.5")}>
          {t("columns.paid")}
        </TableHead>
        <TableCell className="w-8 p-0" />
        <TableHead className={cn(amountCell, "w-32 font-semibold @4xl:w-36.5")}>
          {t("columns.forecast")}
        </TableHead>
        <TableCell className="w-35" />
      </TableRow>
    </TableHeader>
  )
}
