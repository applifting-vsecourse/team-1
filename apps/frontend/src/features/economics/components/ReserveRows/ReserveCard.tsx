import { useId } from "react"
import { ChevronDown } from "lucide-react"
import { useTranslation } from "react-i18next"

import { DateTile } from "@/components/atoms/DateTile"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { formatDate } from "@/lib/date"
import { formatCzk } from "@/lib/money"
import { cn } from "@/lib/utils"

import { ClosedBadge } from "@/features/economics/components/CostRowParts/ClosedBadge"
import { CostConsumption } from "@/features/economics/components/CostRowParts/CostConsumption"
import { Saved } from "@/features/economics/components/CostRowParts/Saved"
import { ExpenseButtons } from "@/features/economics/components/ExpenseRows/ExpenseButtons"
import { expenseLine } from "@/features/economics/components/ExpenseRows/styles"

import { Remaining } from "./Remaining"
import { ReserveMenu } from "./ReserveMenu"
import { itemOf, type ReserveRowsProps } from "./reserveRows"

/** The same on a phone: a group header and a card like an item's. */
// Figma (Design system v2): #953 Náklady · rozpočtová rezerva (360 px) · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28339-259644
// Figma (Design system v2): #953 Rezerva přečerpaná (360 px) · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28344-262113
export function ReserveCard({ reserve, items, isOpen, onOpenChange, actions }: ReserveRowsProps) {
  const { t } = useTranslation("economics")
  const id = useId()
  const name = t("reserve.title")
  const amounts = t("planAndPaid", { plan: formatCzk(reserve.plan), paid: formatCzk(reserve.paid) })
  const closedId = `${id}-closed`
  const description = [
    reserve.closed ? closedId : null,
    `${id}-amounts`,
    !reserve.closed || reserve.overdrawn > 0 ? `${id}-remaining` : null,
    reserve.saved > 0 ? `${id}-saved` : null,
  ]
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
                className={expenseLine}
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
