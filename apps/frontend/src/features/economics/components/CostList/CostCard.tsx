import { useId } from "react"
import { ChevronDown } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { currentLanguage } from "@/i18n"
import { formatCzk } from "@/lib/money"
import { cn } from "@/lib/utils"

import type { ListedCostItem } from "@/features/economics/api/costs"
import { ClosedBadge } from "@/features/economics/components/CostRowParts/ClosedBadge"
import { CostConsumption } from "@/features/economics/components/CostRowParts/CostConsumption"
import { Saved } from "@/features/economics/components/CostRowParts/Saved"
import { ExpenseCardRows } from "@/features/economics/components/ExpenseRows/ExpenseCardRows"
import { OverPlanTooltip } from "@/features/economics/components/OverPlanTooltip"
import { calculationText } from "@/features/economics/lib/calculation"

import { ItemMenu } from "./ItemMenu"
import type { ListProps } from "./types"

/** One item on a phone; opening the card shows its expenses. */
export function CostCard({
  item,
  openIds,
  onOpenChange,
  actions,
}: ListProps & { item: ListedCostItem }) {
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
            {/* The margin starts the 44 px target of the over-plan triangle under the menu's. */}
            <span className="mb-3.5 flex w-full items-center gap-1">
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
