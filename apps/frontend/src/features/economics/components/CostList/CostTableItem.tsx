import { ChevronDown, Plus } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { TableCell, TableRow } from "@/components/ui/table"
import { currentLanguage } from "@/i18n"
import { formatCzk } from "@/lib/money"
import { cn } from "@/lib/utils"

import type { ListedCostItem } from "@/features/economics/api/costs"
import { ClosedBadge } from "@/features/economics/components/CostRowParts/ClosedBadge"
import { CostConsumption } from "@/features/economics/components/CostRowParts/CostConsumption"
import {
  amountCell,
  onRowClick,
  openingRow,
  rowButton,
} from "@/features/economics/components/CostRowParts/costRow"
import { Saved } from "@/features/economics/components/CostRowParts/Saved"
import { ExpenseTableRows } from "@/features/economics/components/ExpenseRows/ExpenseTableRows"
import { OverPlanTooltip } from "@/features/economics/components/OverPlanTooltip"
import { calculationText } from "@/features/economics/lib/calculation"

import { ItemMenu } from "./ItemMenu"
import type { ListProps } from "./types"

/** One item as a row of the table, followed by its expenses when opened. */
export function CostTableItem({
  item,
  openIds,
  onOpenChange,
  actions,
}: ListProps & { item: ListedCostItem }) {
  const { t } = useTranslation("economics")
  const isOpen = openIds.has(item.id)
  return (
    <>
      <TableRow
        className={cn("group h-15", openingRow)}
        onClick={onRowClick(() => {
          onOpenChange(item.id, !isOpen)
        })}
      >
        <TableCell className="pr-2 pl-4 text-base font-semibold wrap-anywhere whitespace-normal">
          <span className="flex flex-wrap items-center gap-2">
            {item.name}
            {item.closed ? <ClosedBadge /> : null}
          </span>
        </TableCell>
        <TableCell className="px-2 text-muted-foreground">
          {calculationText(item, t, currentLanguage())}
        </TableCell>
        <TableCell className={amountCell}>{formatCzk(item.plan)}</TableCell>
        <TableCell className={cn(amountCell, "py-1")}>
          <span className="flex flex-col gap-1">
            <span>{formatCzk(item.paid)}</span>
            <CostConsumption item={item} />
          </span>
        </TableCell>
        <TableCell className="p-0 text-center">
          {item.paid > item.plan ? <OverPlanTooltip amount={item.paid - item.plan} /> : null}
        </TableCell>
        <TableCell className={cn(amountCell, "font-medium")}>
          {formatCzk(item.forecast)}
          <Saved item={item} />
        </TableCell>
        <TableCell className="pr-4 pl-2">
          <div className="flex justify-end">
            {/* A closed item takes no new expense until it is reopened. */}
            {item.closed ? null : (
              <Button
                data-cost-record={item.id}
                variant="ghost"
                size="icon"
                className={rowButton}
                aria-label={t("actions.record", { name: item.name })}
                title={t("actions.record", { name: item.name })}
                onClick={() => {
                  actions.onRecord(item)
                }}
              >
                <Plus aria-hidden />
              </Button>
            )}
            <ItemMenu
              item={item}
              actions={actions}
              className={rowButton}
            />
            <Button
              variant="ghost"
              size="icon"
              className={rowButton}
              aria-expanded={isOpen}
              aria-label={t(isOpen ? "actions.collapse" : "actions.expand", {
                name: item.name,
              })}
              onClick={() => {
                onOpenChange(item.id, !isOpen)
              }}
            >
              <ChevronDown
                aria-hidden
                className={cn(isOpen && "rotate-180")}
              />
            </Button>
          </div>
        </TableCell>
      </TableRow>
      {isOpen ? (
        <ExpenseTableRows
          item={item}
          expenses={item.expenses}
          actions={actions}
        />
      ) : null}
    </>
  )
}
