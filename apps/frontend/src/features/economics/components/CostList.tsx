import { useState } from "react"
import { ChevronDown, Ellipsis } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { currentLanguage } from "@/i18n"
import { formatCzk } from "@/lib/money"
import { cn } from "@/lib/utils"

import type { CostOverview, ListedCostItem } from "@/features/economics/api/costs"
import { calculationText } from "@/features/economics/lib/calculation"

const box = "overflow-hidden rounded-lg border border-border-strong bg-card"
const amountCell = "px-4 text-right tabular-nums"

/**
 * Cost items under their categories with the total: a table from `md`, cards on a phone. Editing
 * and deleting start in the row menu; on a phone editing starts in the opened card and deleting in
 * the edit dialog.
 */
// Figma (Design system v2): #814 Náklady · seznam · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27769-124257 (360 px: node-id=27769-124291); Po přidání 27774-30834 / 27774-31501
// Figma (Design system v2): #815 Náklady · po uložení · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27774-31854 (360 px: node-id=27774-32479); nabídka ⋯ podle #821 27774-38572, rozbalená karta podle #818 27774-34638
// Figma (Design system v2): #816 Náklady · Strava bez potvrzených · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27774-32810 (360 px: node-id=27774-33426); výpočet na mobilní kartě podle #814 27769-124291
export function CostList({
  overview,
  onEdit,
  onDelete,
}: {
  overview: CostOverview
  onEdit: (item: ListedCostItem) => void
  onDelete: (item: ListedCostItem) => void
}) {
  const { t } = useTranslation("economics")
  const { categories, total } = overview

  return (
    <>
      <div className={cn(box, "hidden md:block")}>
        <Table>
          <TableHeader className="text-[13px] [&_tr]:border-b-2">
            <TableRow className="hover:bg-card">
              <TableHead className="px-4 font-semibold">{t("columns.item")}</TableHead>
              <TableHead className="w-40 px-4 font-semibold">{t("columns.calculation")}</TableHead>
              <TableHead className={cn(amountCell, "w-32 font-semibold")}>
                {t("columns.plan")}
              </TableHead>
              <TableHead className={cn(amountCell, "w-36 font-semibold")}>
                {t("columns.forecast")}
              </TableHead>
              <TableCell className="w-17" />
            </TableRow>
          </TableHeader>
          {categories.map((category, index) => (
            <TableBody
              key={category.id}
              // The last row of the table leaves the line to the ink one above the total.
              className={cn(index < categories.length - 1 && "[&_tr:last-child]:border-b")}
            >
              <TableRow className="h-10 bg-wash font-semibold hover:bg-wash">
                <TableHead
                  scope="rowgroup"
                  colSpan={3}
                  className="px-4 font-semibold whitespace-normal"
                >
                  {category.name}
                </TableHead>
                <TableCell className={amountCell}>{formatCzk(category.forecast)}</TableCell>
                <TableCell />
              </TableRow>
              {category.items.map((item) => (
                <TableRow
                  key={item.id}
                  // The row stays mint while its menu is open.
                  className="h-15 hover:bg-accent has-aria-expanded:bg-accent"
                >
                  <TableCell className="px-4 text-base font-semibold wrap-anywhere whitespace-normal">
                    {item.name}
                  </TableCell>
                  <TableCell className="px-4 text-muted-foreground">
                    {calculationText(item, t, currentLanguage())}
                  </TableCell>
                  <TableCell className={amountCell}>{formatCzk(item.plan)}</TableCell>
                  <TableCell className={cn(amountCell, "font-medium")}>
                    {formatCzk(item.forecast)}
                  </TableCell>
                  <TableCell className="px-4 text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          data-cost-item={item.id}
                          variant="ghost"
                          size="icon"
                          // The wash stays while the menu is open.
                          className="size-9 text-muted-foreground hover:bg-wash active:bg-wash data-[state=open]:bg-wash"
                          aria-label={t("actions.menu", { name: item.name })}
                        >
                          <Ellipsis aria-hidden />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          className="px-3 py-2"
                          onSelect={() => {
                            onEdit({
                              ...item,
                              categoryId: category.id,
                              categoryName: category.name,
                            })
                          }}
                        >
                          {t("actions.edit")}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          variant="destructive"
                          // The frames' „danger“ red, as the other delete controls.
                          className="px-3 py-2 data-[variant=destructive]:text-field-error data-[variant=destructive]:focus:text-field-error"
                          onSelect={() => {
                            onDelete({
                              ...item,
                              categoryId: category.id,
                              categoryName: category.name,
                            })
                          }}
                        >
                          {t("actions.delete")}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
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
              <TableCell />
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
            <div className="flex min-h-10 items-center gap-2 border-b border-border bg-wash px-4 font-semibold">
              <h3 className="min-w-0 flex-1 wrap-anywhere">{category.name}</h3>
              <span className="tabular-nums">{formatCzk(category.forecast)}</span>
            </div>
            <ul>
              {category.items.map((item) => (
                <CostCard
                  key={item.id}
                  item={item}
                  onEdit={() => {
                    onEdit({ ...item, categoryId: category.id, categoryName: category.name })
                  }}
                />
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

/** One item on a phone; opening the card shows what can be done with it. */
function CostCard({
  item,
  onEdit,
}: {
  item: CostOverview["categories"][number]["items"][number]
  onEdit: () => void
}) {
  const { t } = useTranslation("economics")
  const [isOpen, setIsOpen] = useState(false)

  return (
    <li className="border-b border-border transition-colors duration-(--duration-fast) ease-(--ease-standard) hover:bg-accent">
      <Collapsible
        open={isOpen}
        onOpenChange={setIsOpen}
      >
        <CollapsibleTrigger
          data-cost-item={item.id}
          className="group flex w-full flex-col gap-2 px-4 py-3 text-left outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid"
        >
          <span className="flex w-full items-center gap-2">
            <span className="min-w-0 flex-1 text-base font-semibold wrap-anywhere">
              {item.name}
            </span>
            <span className="font-medium tabular-nums">{formatCzk(item.forecast)}</span>
            <ChevronDown
              aria-hidden
              className="size-4 shrink-0 text-muted-foreground group-data-[state=open]:rotate-180"
            />
          </span>
          <span className="text-muted-foreground">
            {calculationText(item, t, currentLanguage())} ·{" "}
            {t("planOf", { amount: formatCzk(item.plan) })}
          </span>
        </CollapsibleTrigger>
        <CollapsibleContent className="border-t border-border bg-wash px-4 py-2">
          <Button
            variant="ghost"
            className="h-9 px-3 font-semibold"
            onClick={() => {
              // The frames draw the card closed behind the dialog and after saving.
              setIsOpen(false)
              onEdit()
            }}
          >
            {t("actions.edit")}
          </Button>
        </CollapsibleContent>
      </Collapsible>
    </li>
  )
}
