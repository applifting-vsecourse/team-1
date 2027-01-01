import type { ComponentProps } from "react"
import { useTranslation } from "react-i18next"

import { DateTile } from "@/components/atoms/DateTile"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { formatTermPrice } from "@/lib/money"
import { termDates, termLine, termName } from "@/lib/term-label"
import { cn } from "@/lib/utils"

import type { EventTerm } from "@/features/events/api/terms"
import { TermActions } from "@/features/events/components/TermActions"
import { TermOccupancy } from "@/features/events/components/TermOccupancy"

// Figma (Design system v2): Termíny · karty termínů (360 px) · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28351-290965
// Figma (Design system v2): Termíny · výběr termínů, 3 vybrané (360 px) · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28351-291438
export function MobileTermList({
  terms,
  selectedIds,
  highlightedIds,
  onSelectTerm,
  onTermAction,
}: {
  terms: EventTerm[]
  selectedIds: string[]
  highlightedIds: string[]
  onSelectTerm?: (termId: string, checked: boolean | "indeterminate") => void
  onTermAction: ComponentProps<typeof TermActions>["onAction"]
}) {
  const { t } = useTranslation("events")

  return (
    // Safari drops the list role when Tailwind preflight removes the markers.
    // eslint-disable-next-line jsx-a11y/no-redundant-roles
    <ul
      role="list"
      aria-label={t("terms.title")}
      className="divide-y divide-border"
    >
      {terms.map((term) => {
        const name = termName(term)
        const isSelected = selectedIds.includes(term.id)
        return (
          <li
            key={term.id}
            className={cn(
              "relative flex items-start p-4",
              onSelectTerm ? "gap-2" : "gap-3",
              (isSelected || highlightedIds.includes(term.id)) && "bg-accent",
            )}
          >
            {onSelectTerm ? (
              <Checkbox
                className="relative after:absolute after:-inset-2.5"
                aria-label={t("terms.batch.selectTerm", { name: termLine(term) })}
                checked={isSelected}
                disabled={Boolean(term.cancelledAt)}
                onCheckedChange={(checked) => onSelectTerm(term.id, checked)}
              />
            ) : null}
            <DateTile date={term.startsOn} />
            <div className="flex min-w-0 flex-1 flex-col items-start gap-1 text-sm wrap-anywhere">
              {/* Even without a name, keep the warning's touch target below the actions menu. */}
              <div className="flex min-h-control flex-col gap-1 pr-10">
                <p className="text-base font-semibold">{termDates(term)}</p>
                {name ? <p>{name}</p> : null}
              </div>
              <div className="flex w-full flex-col items-start gap-1 pt-1">
                {term.cancelledAt ? (
                  <Badge variant="inactive">{t("terms.batch.cancelled")}</Badge>
                ) : (
                  <TermOccupancy
                    term={term}
                    isMobile
                  />
                )}
                <p className="text-muted-foreground">
                  {t("terms.batch.priceColumn")}:{" "}
                  <span className="font-medium text-foreground tabular-nums">
                    {formatTermPrice(term.priceCzk)}
                  </span>
                </p>
              </div>
            </div>
            <div className="absolute top-2 right-1">
              <TermActions
                term={term}
                onAction={onTermAction}
                isMobile
              />
            </div>
          </li>
        )
      })}
    </ul>
  )
}
