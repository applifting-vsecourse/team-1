import { useTranslation } from "react-i18next"

import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { formatCzk } from "@/lib/money"
import { cn } from "@/lib/utils"

import type { CostOverview } from "@/features/economics/api/costs"

const box = "overflow-hidden rounded-lg border border-border-strong bg-card"
const amountCell = "px-4 text-right tabular-nums"

/**
 * Cost items under their categories with the total: a table from `md`, cards on a phone. The item
 * that was just added keeps the selected surface.
 */
// Figma (Design system v2): #814 Náklady · seznam · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27769-124257 (360 px: node-id=27769-124291); Po přidání 27774-30834 / 27774-31501
export function CostList({
  overview,
  createdId,
}: {
  overview: CostOverview
  createdId: string | null
}) {
  const { t } = useTranslation("economics")
  const { categories, total } = overview

  return (
    <>
      <div className={cn(box, "hidden md:block")}>
        <Table>
          <TableHeader className="bg-wash [&_tr]:border-b-0">
            <TableRow className="hover:bg-wash">
              <TableHead className="px-4 text-muted-foreground">{t("columns.item")}</TableHead>
              <TableHead className="w-40 px-4 text-muted-foreground">
                {t("columns.calculation")}
              </TableHead>
              <TableHead className={cn(amountCell, "w-32 text-muted-foreground")}>
                {t("columns.plan")}
              </TableHead>
              <TableHead className={cn(amountCell, "w-36 text-muted-foreground")}>
                {t("columns.forecast")}
              </TableHead>
            </TableRow>
          </TableHeader>
          {categories.map((category, index) => (
            <TableBody
              key={category.id}
              // The last row of the table leaves the line to the ink one above the total.
              className={cn(index < categories.length - 1 && "[&_tr:last-child]:border-b")}
            >
              <TableRow className="h-10 bg-wash font-medium hover:bg-wash">
                <TableHead
                  scope="rowgroup"
                  colSpan={3}
                  className="px-4 whitespace-normal"
                >
                  {category.name}
                </TableHead>
                <TableCell className={amountCell}>{formatCzk(category.forecast)}</TableCell>
              </TableRow>
              {category.items.map((item) => (
                <TableRow
                  key={item.id}
                  data-created={item.id === createdId || undefined}
                  className={cn(
                    "h-15",
                    item.id === createdId ? "bg-accent hover:bg-accent" : "hover:bg-card",
                  )}
                >
                  <TableCell className="px-4 text-base font-semibold wrap-anywhere whitespace-normal">
                    {item.name}
                  </TableCell>
                  <TableCell className="px-4 text-muted-foreground">
                    {t(`calculation.${item.calculation}`)}
                  </TableCell>
                  <TableCell className={amountCell}>{formatCzk(item.plan)}</TableCell>
                  <TableCell className={cn(amountCell, "font-medium")}>
                    {formatCzk(item.forecast)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          ))}
          <TableFooter className="border-border-strong bg-wash">
            <TableRow className="h-13 hover:bg-wash">
              <TableCell
                colSpan={2}
                className="px-4 text-base font-semibold"
              >
                {t("total")}
              </TableCell>
              <TableCell className={amountCell}>{formatCzk(total.plan)}</TableCell>
              <TableCell className={amountCell}>{formatCzk(total.forecast)}</TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </div>

      <div
        role="group"
        aria-label={t("title")}
        className={cn(box, "text-sm md:hidden")}
      >
        {categories.map((category) => (
          <section key={category.id}>
            <div className="flex min-h-10 items-center gap-2 border-b border-border bg-wash px-4 font-medium">
              <h3 className="min-w-0 flex-1 wrap-anywhere">{category.name}</h3>
              <span className="tabular-nums">{formatCzk(category.forecast)}</span>
            </div>
            <ul>
              {category.items.map((item) => (
                <li
                  key={item.id}
                  data-created={item.id === createdId || undefined}
                  className={cn(
                    "flex flex-col gap-2 border-b border-border px-4 py-3",
                    item.id === createdId && "bg-accent",
                  )}
                >
                  <div className="flex items-center gap-2">
                    <span className="min-w-0 flex-1 text-base font-semibold wrap-anywhere">
                      {item.name}
                    </span>
                    <span className="font-medium tabular-nums">{formatCzk(item.forecast)}</span>
                  </div>
                  <p className="text-muted-foreground">
                    {t("planOf", { amount: formatCzk(item.plan) })}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <div className="flex flex-col gap-1 border-t border-border-strong bg-wash px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="flex-1 text-base font-semibold">{t("total")}</span>
            <span className="font-medium tabular-nums">{formatCzk(total.forecast)}</span>
          </div>
          <p className="text-muted-foreground">{t("planOf", { amount: formatCzk(total.plan) })}</p>
        </div>
      </div>
    </>
  )
}
