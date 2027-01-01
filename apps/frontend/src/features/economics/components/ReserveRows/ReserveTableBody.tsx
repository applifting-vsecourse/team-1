import { Fragment } from "react"
import { ChevronDown, Plus } from "lucide-react"
import { useTranslation } from "react-i18next"

import { DateTile } from "@/components/atoms/DateTile"
import { Button } from "@/components/ui/button"
import { TableBody, TableCell, TableHead, TableRow } from "@/components/ui/table"
import { formatDate } from "@/lib/date"
import { formatCzk } from "@/lib/money"
import { cn } from "@/lib/utils"

import { ClosedBadge } from "@/features/economics/components/CostRowParts/ClosedBadge"
import { CostConsumption } from "@/features/economics/components/CostRowParts/CostConsumption"
import {
  amountCell,
  onRowClick,
  openingRow,
  rowButton,
} from "@/features/economics/components/CostRowParts/costRow"
import { Saved } from "@/features/economics/components/CostRowParts/Saved"
import { ExpenseButtons } from "@/features/economics/components/ExpenseRows/ExpenseButtons"
import { expenseLine } from "@/features/economics/components/ExpenseRows/styles"

import { Remaining } from "./Remaining"
import { ReserveMenu } from "./ReserveMenu"
import { itemOf, type ReserveRowsProps } from "./reserveRows"

/**
 * The reserve outside the categories as rows of the table: its own group, the reserve and, opened,
 * what was drawn from it.
 */
// Figma (Design system v2): #953 Náklady · rozpočtová rezerva · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28339-259042
// Figma (Design system v2): #953 Rezerva přečerpaná · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28344-261526
export function ReserveTableBody({
  reserve,
  items,
  isOpen,
  onOpenChange,
  actions,
}: ReserveRowsProps) {
  const { t } = useTranslation("economics")
  const name = t("reserve.title")

  return (
    <TableBody>
      <TableRow className="h-10 bg-wash font-semibold hover:bg-wash">
        <TableHead
          scope="rowgroup"
          colSpan={5}
          className="pr-2 pl-4 font-semibold whitespace-normal"
        >
          {t("reserve.group")}
        </TableHead>
        <TableCell className={amountCell}>{formatCzk(reserve.forecast)}</TableCell>
        <TableCell />
      </TableRow>
      <TableRow
        className={cn("group h-15 border-b", openingRow)}
        onClick={onRowClick(() => {
          onOpenChange(!isOpen)
        })}
      >
        <TableCell className="pr-2 pl-4 text-base font-semibold wrap-anywhere whitespace-normal">
          <span className="flex flex-wrap items-center gap-2">
            {name}
            {reserve.closed ? <ClosedBadge /> : null}
          </span>
        </TableCell>
        <TableCell className="px-2 text-muted-foreground">{t("calculation.FIXED")}</TableCell>
        <TableCell className={amountCell}>{formatCzk(reserve.plan)}</TableCell>
        <TableCell className={cn(amountCell, "py-1")}>
          <span className="flex flex-col gap-1">
            <span>{formatCzk(reserve.paid)}</span>
            <CostConsumption item={reserve} />
            <Remaining
              reserve={reserve}
              className="justify-end"
            />
          </span>
        </TableCell>
        <TableCell />
        <TableCell className={cn(amountCell, "font-medium")}>
          {formatCzk(reserve.forecast)}
          <Saved item={reserve} />
        </TableCell>
        <TableCell className="pr-4 pl-2">
          <div className="flex justify-end">
            {reserve.closed ? null : (
              <Button
                data-reserve-record
                variant="ghost"
                size="icon"
                className={rowButton}
                aria-label={t("actions.record", { name })}
                title={t("actions.record", { name })}
                onClick={actions.onDraw}
              >
                <Plus aria-hidden />
              </Button>
            )}
            <ReserveMenu
              reserve={reserve}
              actions={actions}
              className={rowButton}
            />
            <Button
              variant="ghost"
              size="icon"
              className={rowButton}
              aria-expanded={isOpen}
              aria-label={t(isOpen ? "actions.collapse" : "actions.expand", { name })}
              onClick={() => {
                onOpenChange(!isOpen)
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
        reserve.expenses.length ? (
          <Fragment>
            {reserve.expenses.map((draw) => {
              const item = itemOf(items, draw)
              return (
                <TableRow
                  key={draw.id}
                  aria-label={t("reserve.draws")}
                  className="border-b-0 hover:bg-accent"
                >
                  <TableCell className="p-0 whitespace-normal">
                    <div
                      className={`${expenseLine} ml-6 flex items-center gap-4 py-1.5 pr-2 pl-10`}
                    >
                      <DateTile date={draw.date} />
                      <span className="sr-only">{formatDate(draw.date)}</span>
                      {draw.description ? (
                        <span className="min-w-0 wrap-anywhere">{draw.description}</span>
                      ) : null}
                    </div>
                  </TableCell>
                  <TableCell className="px-2 wrap-anywhere whitespace-normal text-muted-foreground">
                    {item ? t("reserve.forItem", { name: item.name }) : t("expense.noItem")}
                  </TableCell>
                  <TableCell />
                  <TableCell className="px-2 text-right tabular-nums">
                    {formatCzk(draw.amount)}
                  </TableCell>
                  <TableCell colSpan={2} />
                  <TableCell className="pr-4 pl-2">
                    <ExpenseButtons
                      item={item}
                      expense={draw}
                      actions={actions}
                      isLocked={reserve.closed}
                    />
                  </TableCell>
                </TableRow>
              )
            })}
            <TableRow className="h-2 hover:bg-card">
              <TableCell
                colSpan={7}
                className="p-0"
              />
            </TableRow>
          </Fragment>
        ) : (
          <TableRow className="hover:bg-card">
            <TableCell
              colSpan={7}
              className="py-3 pl-10 text-muted-foreground"
            >
              {t("reserve.noDraws")}
            </TableCell>
          </TableRow>
        )
      ) : null}
    </TableBody>
  )
}
