import { Fragment, useId } from "react"
import { ChevronDown, Ellipsis, Lock, Pencil, Plus, TriangleAlert, Undo2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { DateTile } from "@/components/atoms/DateTile"
import {
  rowMenuItemClassName,
  rowMenuLabelClassName,
} from "@/components/molecules/rowMenuClassNames"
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
import { TableBody, TableCell, TableHead, TableRow } from "@/components/ui/table"
import { formatDate } from "@/lib/date"
import { formatCzk } from "@/lib/money"
import { cn } from "@/lib/utils"

import type { ListedCostItem, Reserve, ReserveExpense } from "@/features/economics/api/costs"
import {
  amountCell,
  ClosedBadge,
  CostConsumption,
  onRowClick,
  openingRow,
  rowButton,
  Saved,
} from "@/features/economics/components/CostRowParts"
import {
  ExpenseButtons,
  line,
  type ExpenseActions,
} from "@/features/economics/components/ExpenseRows"

export type ReserveActions = ExpenseActions & {
  /** Opens „Zapsat výdaj“ without an item and with the reserve ticked. */
  onDraw: () => void
  onEdit: () => void
  /** Closes the reserve, or reopens it (D-212). */
  onSetClosed: (isClosed: boolean) => void
}

export type ReserveRowsProps = {
  reserve: Reserve
  /** The items of the event: a draw for one of them opens in its dialog. */
  items: ListedCostItem[]
  isOpen: boolean
  onOpenChange: (isOpen: boolean) => void
  actions: ReserveActions
}

const itemOf = (items: ListedCostItem[], draw: ReserveExpense) =>
  items.find(({ id }) => id === draw.costItemId) ?? null

/** „Zbývá: X“ under the bar, or in red how much the draws exceed the reserve. */
function Remaining({
  reserve,
  id,
  className,
}: {
  reserve: Reserve
  id?: string
  className?: string
}) {
  const { t } = useTranslation("economics")
  if (reserve.overdrawn > 0 && !reserve.closed) {
    return (
      <span
        id={id}
        className={cn(
          "flex items-center gap-1 text-xs/4.5 font-medium text-field-error",
          className,
        )}
      >
        <TriangleAlert
          aria-hidden
          className="size-4 shrink-0"
        />
        {t("reserve.overdrawn", { amount: formatCzk(reserve.overdrawn) })}
      </span>
    )
  }
  if (reserve.closed) return null
  return (
    <span
      id={id}
      className={cn("block text-xs/4.5 font-medium text-muted-foreground", className)}
    >
      {t("reserve.remaining", { amount: formatCzk(reserve.remaining) })}
    </span>
  )
}

function ReserveMenu({
  actions,
  reserve,
  className,
  hasDraw = false,
}: {
  actions: ReserveActions
  reserve: Reserve
  className?: string
  /** On a phone the row has no „+“, so recording is in the menu. */
  hasDraw?: boolean
}) {
  const { t } = useTranslation("economics")
  const name = t("reserve.title")

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          data-reserve-menu
          variant="ghost"
          size="icon"
          className={className}
          aria-label={t("actions.menu", { name })}
        >
          <Ellipsis aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {reserve.closed && !hasDraw ? null : (
          <DropdownMenuLabel className={rowMenuLabelClassName}>{name}</DropdownMenuLabel>
        )}
        {reserve.closed ? (
          <DropdownMenuItem
            className={rowMenuItemClassName}
            onSelect={() => {
              actions.onSetClosed(false)
            }}
          >
            <Undo2 aria-hidden />
            {t("reserve.reopen")}
          </DropdownMenuItem>
        ) : (
          <>
            {hasDraw ? (
              <DropdownMenuItem
                data-reserve-record
                className={rowMenuItemClassName}
                onSelect={actions.onDraw}
              >
                <Plus aria-hidden />
                {t("expense.record")}
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuItem
              className={rowMenuItemClassName}
              onSelect={actions.onEdit}
            >
              <Pencil aria-hidden />
              {t("reserve.edit")}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className={rowMenuItemClassName}
              onSelect={() => {
                actions.onSetClosed(true)
              }}
            >
              <Lock aria-hidden />
              {t("reserve.close")}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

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
                    <div className={`${line} ml-6 flex items-center gap-4 py-1.5 pr-2 pl-10`}>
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

/** The same on a phone: a group header and a card like an item's. */
// Figma (Design system v2): #953 Náklady · rozpočtová rezerva (360 px) · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28339-259644
// Figma (Design system v2): #953 Rezerva přečerpaná (360 px) · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28344-262113
export function ReserveCard({ reserve, items, isOpen, onOpenChange, actions }: ReserveRowsProps) {
  const { t } = useTranslation("economics")
  const id = useId()
  const name = t("reserve.title")
  const amounts = t("planAndPaid", { plan: formatCzk(reserve.plan), paid: formatCzk(reserve.paid) })
  const closedId = `${id}-closed`
  const description = [reserve.closed ? closedId : null, `${id}-amounts`, `${id}-remaining`]
    .filter(Boolean)
    .join(" ")

  return (
    <section>
      <div className="flex min-h-10 items-center gap-2 border-b border-border bg-wash px-4 font-semibold">
        <h3 className="min-w-0 flex-1 wrap-anywhere">{t("reserve.group")}</h3>
        <span className="tabular-nums">{formatCzk(reserve.forecast)}</span>
      </div>
      <Collapsible
        open={isOpen}
        onOpenChange={onOpenChange}
      >
        <div className="group relative border-b border-border transition-colors duration-(--duration-fast) ease-(--ease-standard) hover:bg-accent">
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
                {name}
              </span>
              <span
                id={`${id}-forecast`}
                className="font-medium tabular-nums"
              >
                {formatCzk(reserve.forecast)}
              </span>
              {/* The room of the menu button, which stands over it. */}
              <span
                aria-hidden
                className="w-11 shrink-0"
              />
              <ChevronDown
                aria-hidden
                className={cn("size-4 shrink-0 text-muted-foreground", isOpen && "rotate-180")}
              />
            </span>
            {reserve.closed ? <ClosedBadge id={closedId} /> : null}
            <span className="flex w-full flex-col gap-1">
              <span
                id={`${id}-amounts`}
                className="text-muted-foreground"
              >
                {amounts}
              </span>
              <CostConsumption
                item={reserve}
                isDecorative
              />
              <Remaining
                reserve={reserve}
                id={`${id}-remaining`}
              />
              <Saved
                item={reserve}
                id={`${id}-saved`}
              />
            </span>
          </div>
          <div className="absolute top-0.5 right-9">
            <ReserveMenu
              reserve={reserve}
              actions={actions}
              hasDraw
              className="size-control text-muted-foreground hover:bg-wash active:bg-wash data-[state=open]:bg-wash"
            />
          </div>
        </div>
        <CollapsibleContent>
          {reserve.expenses.length ? (
            <div className="border-b border-border pb-2 pl-4">
              <ul
                aria-label={t("reserve.draws")}
                className={line}
              >
                {reserve.expenses.map((draw) => {
                  const item = itemOf(items, draw)
                  return (
                    <li
                      key={draw.id}
                      className="flex min-h-13 items-center gap-2 py-1.5 pr-2 pl-4 transition-colors duration-(--duration-fast) ease-(--ease-standard) hover:bg-accent"
                    >
                      <DateTile date={draw.date} />
                      <span className="sr-only">{formatDate(draw.date)}</span>
                      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                        {draw.description ? (
                          <span className="wrap-anywhere">{draw.description}</span>
                        ) : null}
                        <span className="font-medium tabular-nums">{formatCzk(draw.amount)}</span>
                        <span className="wrap-anywhere text-muted-foreground">
                          {item ? item.name : t("expense.noItem")}
                        </span>
                      </span>
                      <ExpenseButtons
                        item={item}
                        expense={draw}
                        actions={actions}
                        isLocked={reserve.closed}
                      />
                    </li>
                  )
                })}
              </ul>
            </div>
          ) : (
            <p className="border-b border-border pt-2 pr-4 pb-3 pl-8 text-muted-foreground">
              {t("reserve.noDraws")}
            </p>
          )}
        </CollapsibleContent>
      </Collapsible>
    </section>
  )
}
