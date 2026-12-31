import { Fragment, useId, type MouseEvent } from "react"
import { ChevronDown, Ellipsis, Lock, Pencil, Plus, Trash2, Undo2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import {
  rowMenuDeleteClassName,
  rowMenuItemClassName,
  rowMenuLabelClassName,
} from "@/components/molecules/rowMenuClassNames"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Progress } from "@/components/ui/progress"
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
import { ExpenseCardRows } from "@/features/economics/components/ExpenseRows/ExpenseCardRows"
import { ExpenseTableRows } from "@/features/economics/components/ExpenseRows/ExpenseTableRows"
import type { ExpenseActions } from "@/features/economics/components/ExpenseRows/types"
import { OverPlanTooltip } from "@/features/economics/components/OverPlanTooltip"
import { calculationText } from "@/features/economics/lib/calculation"
import { UNASSIGNED_EXPENSES } from "@/features/economics/lib/expense"

const box = "overflow-hidden rounded-lg border border-border-strong bg-card"
// Mint while pointed at or while its menu is open, not just for being opened.
const openingRow =
  "cursor-pointer hover:bg-accent has-aria-expanded:bg-card has-aria-expanded:hover:bg-accent has-[[aria-haspopup=menu][aria-expanded=true]]:bg-accent"
const amountCell = "px-2 text-right tabular-nums"
// The wash stays while the menu is open.
const rowButton =
  "size-9 text-muted-foreground hover:bg-wash active:bg-wash data-[state=open]:bg-wash"

type Actions = ExpenseActions & {
  onRecord: (item: ListedCostItem | null) => void
  onEdit: (item: ListedCostItem) => void
  onDelete: (item: ListedCostItem) => void
  /** Closes the item, or reopens it (D-212). */
  onSetClosed: (item: ListedCostItem, isClosed: boolean) => void
}

type ListProps = {
  /** Ids of the opened items. */
  openIds: ReadonlySet<string>
  onOpenChange: (itemId: string, isOpen: boolean) => void
  actions: Actions
}

/** A click anywhere on the row outside its buttons opens or closes it. */
const onRowClick = (toggle: () => void) => (event: MouseEvent<HTMLTableRowElement>) => {
  // Portaled menu events bubble through React even though they are outside the row.
  if (
    event.target instanceof Element &&
    event.currentTarget.contains(event.target) &&
    !event.target.closest("button")
  ) {
    const selection = event.currentTarget.ownerDocument.getSelection()
    if (
      selection &&
      !selection.isCollapsed &&
      selection.getRangeAt(0).intersectsNode(event.currentTarget)
    ) {
      return
    }
    toggle()
  }
}

/**
 * Cost items under their categories with the total: a table where there is room for its columns,
 * cards otherwise. An opened item lists its expenses. Deleting an item starts in the row menu; on
 * a phone it starts in the edit dialog.
 */
// Figma (Design system v2): #814 Náklady · seznam · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27769-124257 (360 px: node-id=27769-124291); Po přidání 27774-30834 / 27774-31501
// Figma (Design system v2): #815 Náklady · po uložení · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27774-31854 (360 px: node-id=27774-32479); nabídka ⋯ podle #821 27774-38572
// Figma (Design system v2): #816 Náklady · Strava bez potvrzených · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27774-32810 (360 px: node-id=27774-33426); výpočet na mobilní kartě podle #814 27769-124291
// Figma (Design system v2): #818 Náklady · rozbalená položka · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27774-33748 (360 px: node-id=27774-34402)
// Figma (Design system v2): #820 Výdaje bez položky · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27774-36862 (360 px: node-id=27774-37545)
export function CostList({
  categories: categoryGroups,
  unassignedExpenses,
  total,
  isFiltered,
  ...props
}: ListProps &
  Pick<CostOverview, "categories" | "total"> & {
    isFiltered: boolean
    unassignedExpenses?: CostOverview["unassignedExpenses"]
  }) {
  const { t } = useTranslation("economics")
  const { openIds, onOpenChange, actions } = props
  const categories = categoryGroups.filter(({ items }) => items.length > 0)
  const totalLabel = t(isFiltered ? "categoryFilter.total" : "total")
  const unassignedLabel = t("expense.unassigned")
  const unassignedAmount = formatCzk(unassignedExpenses?.paid ?? 0)
  const unassigned = unassignedExpenses?.expenses ?? []
  const isUnassignedOpen = openIds.has(UNASSIGNED_EXPENSES)
  const hasUnassignedExpenses = unassigned.length > 0

  return (
    <div className="@container">
      <div className={cn(box, "hidden @3xl:block")}>
        <Table>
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
          {categories.map((category, index) => (
            <TableBody
              key={category.id}
              // The last row of the table leaves the line to the ink one above the total.
              className={cn(
                (hasUnassignedExpenses || index < categories.length - 1) &&
                  "[&_tr:last-child]:border-b",
              )}
            >
              <TableRow className="h-10 bg-wash font-semibold hover:bg-wash">
                <TableHead
                  scope="rowgroup"
                  colSpan={5}
                  className="pr-2 pl-4 font-semibold whitespace-normal"
                >
                  {category.name}
                </TableHead>
                <TableCell className={amountCell}>{formatCzk(category.forecast)}</TableCell>
                <TableCell />
              </TableRow>
              {category.items.map((row) => {
                const item = { ...row, categoryId: category.id, categoryName: category.name }
                const isOpen = openIds.has(item.id)
                return (
                  <Fragment key={item.id}>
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
                        {item.paid > item.plan ? (
                          <OverPlanTooltip amount={item.paid - item.plan} />
                        ) : null}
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
                  </Fragment>
                )
              })}
            </TableBody>
          ))}
          {hasUnassignedExpenses ? (
            <TableBody>
              <TableRow
                className={cn("h-15 border-b", openingRow)}
                onClick={onRowClick(() => {
                  onOpenChange(UNASSIGNED_EXPENSES, !isUnassignedOpen)
                })}
              >
                <TableCell className="pr-2 pl-4 text-base font-semibold">
                  {unassignedLabel}
                </TableCell>
                <TableCell className="px-2 text-muted-foreground">—</TableCell>
                <TableCell className={amountCell}>—</TableCell>
                <TableCell className={amountCell}>{unassignedAmount}</TableCell>
                <TableCell />
                <TableCell className={cn(amountCell, "font-medium")}>{unassignedAmount}</TableCell>
                <TableCell className="pr-4 pl-2">
                  <div className="flex justify-end">
                    <DropdownMenu modal={false}>
                      <DropdownMenuTrigger asChild>
                        <Button
                          data-expense-unassigned-menu
                          variant="ghost"
                          size="icon"
                          className={rowButton}
                          aria-label={t("actions.menu", { name: unassignedLabel })}
                        >
                          <Ellipsis aria-hidden />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem
                          onSelect={() => {
                            actions.onRecord(null)
                          }}
                        >
                          {t("expense.record")}
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                    <Button
                      data-expense-unassigned
                      variant="ghost"
                      size="icon"
                      className={rowButton}
                      aria-expanded={isUnassignedOpen}
                      aria-label={t(isUnassignedOpen ? "actions.collapse" : "actions.expand", {
                        name: unassignedLabel,
                      })}
                      onClick={() => {
                        onOpenChange(UNASSIGNED_EXPENSES, !isUnassignedOpen)
                      }}
                    >
                      <ChevronDown
                        aria-hidden
                        className={cn(isUnassignedOpen && "rotate-180")}
                      />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
              {isUnassignedOpen ? (
                <ExpenseTableRows
                  item={null}
                  expenses={unassigned}
                  actions={actions}
                />
              ) : null}
            </TableBody>
          ) : null}
          <TableFooter className="border-border-strong bg-wash">
            <TableRow className="h-13 hover:bg-wash">
              <TableCell
                colSpan={2}
                className="pr-2 pl-4 text-base font-semibold"
              >
                {totalLabel}
              </TableCell>
              <TableCell className={amountCell}>{formatCzk(total.plan)}</TableCell>
              <TableCell className={amountCell}>{formatCzk(total.paid)}</TableCell>
              <TableCell />
              <TableCell className={amountCell}>{formatCzk(total.forecast)}</TableCell>
              <TableCell />
            </TableRow>
          </TableFooter>
        </Table>
      </div>

      <div
        role="group"
        aria-label={t("title")}
        className={cn(box, "text-sm @3xl:hidden")}
      >
        {categories.map((category) => (
          <section key={category.id}>
            <div className="flex min-h-10 items-center gap-2 border-b border-border bg-wash px-4 font-semibold">
              <h3 className="min-w-0 flex-1 wrap-anywhere">{category.name}</h3>
              <span className="tabular-nums">{formatCzk(category.forecast)}</span>
            </div>
            <ul>
              {category.items.map((row) => (
                <CostCard
                  key={row.id}
                  item={{ ...row, categoryId: category.id, categoryName: category.name }}
                  {...props}
                />
              ))}
            </ul>
          </section>
        ))}
        {hasUnassignedExpenses ? (
          <Collapsible
            open={isUnassignedOpen}
            onOpenChange={(isOpen) => {
              onOpenChange(UNASSIGNED_EXPENSES, isOpen)
            }}
          >
            <CollapsibleTrigger
              data-expense-unassigned
              className="group flex w-full flex-col gap-2 px-4 py-3 text-left hover:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid"
            >
              <span className="flex w-full items-center gap-2">
                <span className="min-w-0 flex-1 text-base font-semibold wrap-anywhere">
                  {unassignedLabel}
                </span>
                <span className="font-medium tabular-nums">{unassignedAmount}</span>
                <ChevronDown
                  aria-hidden
                  className="size-4 shrink-0 text-muted-foreground group-data-[state=open]:rotate-180"
                />
              </span>
              <span className="text-muted-foreground">
                {t("expense.paid", { amount: unassignedAmount })}
              </span>
            </CollapsibleTrigger>
            <CollapsibleContent>
              <ExpenseCardRows
                item={null}
                expenses={unassigned}
                actions={actions}
              />
            </CollapsibleContent>
          </Collapsible>
        ) : null}
        <div className="flex flex-col gap-1 border-t border-border-strong bg-wash px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="flex-1 text-base font-semibold">{totalLabel}</span>
            <span className="font-medium tabular-nums">{formatCzk(total.forecast)}</span>
          </div>
          <p className="text-muted-foreground">
            {t("planAndPaid", { plan: formatCzk(total.plan), paid: formatCzk(total.paid) })}
          </p>
        </div>
      </div>
    </div>
  )
}

// Figma (Design system v2): #822 Náklady · překročení · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27774-41048 (mobil: node-id=27774-41666)
function CostConsumption({
  item: { plan, paid },
  isDecorative = false,
}: {
  item: Pick<ListedCostItem, "plan" | "paid">
  /** The phone reads the amounts as the description of its toggle. */
  isDecorative?: boolean
}) {
  const { t } = useTranslation("economics")
  const isOverPlan = paid > plan
  const fill = isOverPlan ? 100 : plan > 0 ? (paid / plan) * 100 : 0

  return (
    <Progress
      value={fill}
      role="meter"
      aria-hidden={isDecorative || undefined}
      aria-label={t("consumption.label")}
      aria-valuetext={t("consumption.value", { paid: formatCzk(paid), plan: formatCzk(plan) })}
      className={cn(
        "h-1 rounded-sm bg-accent! group-hover:bg-wash!",
        isOverPlan
          ? "[&_[data-slot=progress-indicator]]:bg-field-error"
          : "dark:[&_[data-slot=progress-indicator]]:bg-link",
      )}
    />
  )
}

function ItemMenu({
  item,
  actions,
  className,
  hasRecord = false,
}: {
  item: ListedCostItem
  actions: Actions
  className?: string
  /** On a phone the row has no „+“, so recording is in the menu. */
  hasRecord?: boolean
}) {
  const { t } = useTranslation("economics")

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          data-cost-item={item.id}
          variant="ghost"
          size="icon"
          className={className}
          aria-label={t("actions.menu", { name: item.name })}
        >
          <Ellipsis aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {/* The frames name the item above its actions; the closed one's desktop menu has no header. */}
        {item.closed && !hasRecord ? null : (
          <DropdownMenuLabel className={rowMenuLabelClassName}>{item.name}</DropdownMenuLabel>
        )}
        {item.closed ? (
          <DropdownMenuItem
            className={rowMenuItemClassName}
            onSelect={() => {
              actions.onSetClosed(item, false)
            }}
          >
            <Undo2 aria-hidden />
            {t("actions.reopen")}
          </DropdownMenuItem>
        ) : (
          <>
            {hasRecord ? (
              <DropdownMenuItem
                data-cost-record={item.id}
                className={rowMenuItemClassName}
                onSelect={() => {
                  actions.onRecord(item)
                }}
              >
                <Plus aria-hidden />
                {t("expense.record")}
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuItem
              className={rowMenuItemClassName}
              onSelect={() => {
                actions.onEdit(item)
              }}
            >
              <Pencil aria-hidden />
              {t("actions.edit")}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className={rowMenuItemClassName}
              onSelect={() => {
                actions.onSetClosed(item, true)
              }}
            >
              <Lock aria-hidden />
              {t("actions.close")}
            </DropdownMenuItem>
            <DropdownMenuItem
              variant="destructive"
              className={rowMenuDeleteClassName}
              onSelect={() => {
                actions.onDelete(item)
              }}
            >
              <Trash2 aria-hidden />
              {t("actions.delete")}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** One item on a phone; opening the card shows its expenses. */
function CostCard({ item, openIds, onOpenChange, actions }: ListProps & { item: ListedCostItem }) {
  const { t } = useTranslation("economics")
  const id = useId()
  const amounts = t("planAndPaid", { plan: formatCzk(item.plan), paid: formatCzk(item.paid) })
  const overPlan = item.paid - item.plan
  const warningId = `${id}-warning`
  const savedId = `${id}-saved`
  const closedId = `${id}-closed`
  // The phone reads the state of a closed item and its saving with the amounts, as the toggle's description.
  const description = [
    item.closed ? closedId : null,
    `${id}-amounts`,
    overPlan > 0 ? warningId : null,
    item.closed && item.saved > 0 ? savedId : null,
  ]
    .filter(Boolean)
    .join(" ")

  return (
    <li className="border-b border-border">
      <Collapsible
        open={openIds.has(item.id)}
        onOpenChange={(isOpen) => {
          onOpenChange(item.id, isOpen)
        }}
      >
        <div className="group relative transition-colors duration-(--duration-fast) ease-(--ease-standard) hover:bg-accent">
          <CollapsibleTrigger
            aria-labelledby={`${id}-name ${id}-forecast`}
            aria-describedby={description}
            className="absolute inset-0 w-full outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid"
          />
          <div className="pointer-events-none relative flex flex-col gap-2 px-4 py-3">
            <span className="flex w-full items-center gap-1">
              <span
                id={`${id}-name`}
                className="min-w-0 flex-1 text-base font-semibold wrap-anywhere"
              >
                {item.name}
              </span>
              <span
                id={`${id}-forecast`}
                className="font-medium tabular-nums"
              >
                {formatCzk(item.forecast)}
              </span>
              {/* The room of the menu button, which stands over it. */}
              <span
                aria-hidden
                className="w-11 shrink-0"
              />
              <ChevronDown
                aria-hidden
                className={cn(
                  "size-4 shrink-0 text-muted-foreground",
                  openIds.has(item.id) && "rotate-180",
                )}
              />
            </span>
            {item.closed ? <ClosedBadge id={closedId} /> : null}
            <span className="flex w-full flex-col gap-1">
              <span className="grid grid-cols-[minmax(0,auto)_2rem] items-center justify-start gap-1">
                <span
                  id={`${id}-amounts`}
                  className="text-muted-foreground"
                >
                  {item.calculation === "FIXED"
                    ? amounts
                    : `${calculationText(item, t, currentLanguage())} · ${amounts}`}
                </span>
                {overPlan > 0 ? (
                  <OverPlanTooltip
                    id={warningId}
                    amount={overPlan}
                    className="pointer-events-auto -my-2"
                  />
                ) : null}
              </span>
              <CostConsumption
                item={item}
                isDecorative
              />
              <Saved
                item={item}
                id={savedId}
              />
            </span>
          </div>
          <div className="absolute top-0.5 right-9">
            <ItemMenu
              item={item}
              actions={actions}
              hasRecord
              className="size-control text-muted-foreground hover:bg-wash active:bg-wash data-[state=open]:bg-wash"
            />
          </div>
        </div>
        <CollapsibleContent>
          <ExpenseCardRows
            item={item}
            expenses={item.expenses}
            actions={actions}
          />
        </CollapsibleContent>
      </Collapsible>
    </li>
  )
}

/** The pill next to the name of a closed item. */
function ClosedBadge({ id }: { id?: string }) {
  const { t } = useTranslation("economics")
  return (
    <Badge
      id={id}
      className="bg-wash"
    >
      {t("closed.badge")}
    </Badge>
  )
}

/** „Ušetřeno: X“ under the amount that counts into the result, when a closed item came under its plan. */
function Saved({ item, id }: { item: ListedCostItem; id?: string }) {
  const { t } = useTranslation("economics")
  if (!item.closed || item.saved <= 0) return null
  return (
    <span
      id={id}
      className="block text-xs/4.5 font-medium text-muted-foreground"
    >
      {t("closed.saved", { amount: formatCzk(item.saved) })}
    </span>
  )
}
