import { useTranslation } from "react-i18next"

import { formatCzk } from "@/lib/money"
import { cn } from "@/lib/utils"

import type { CostOverview } from "@/features/economics/api/costs"
import { ReserveCard } from "@/features/economics/components/ReserveRows/ReserveCard"
import type { ReserveRowsProps } from "@/features/economics/components/ReserveRows/reserveRows"

import { CostCard } from "./CostCard"
import { CostCardsTotal } from "./CostCardsTotal"
import { box } from "./styles"
import type { ListProps } from "./types"
import { UnassignedCard } from "./UnassignedCard"

/** The same list as cards. */
export function CostCards({
  categories,
  unassigned,
  totalLabel,
  total,
  reserve,
  ...props
}: ListProps &
  Pick<CostOverview, "categories" | "total"> & {
    unassigned?: CostOverview["unassignedExpenses"]
    totalLabel: string
    reserve?: ReserveRowsProps
  }) {
  const { t } = useTranslation("economics")
  return (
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
      {unassigned ? (
        <UnassignedCard
          unassigned={unassigned}
          {...props}
        />
      ) : null}
      {reserve ? (
        <ReserveCard
          key={reserve.reserve.id}
          {...reserve}
        />
      ) : null}
      <CostCardsTotal
        label={totalLabel}
        total={total}
      />
    </div>
  )
}
