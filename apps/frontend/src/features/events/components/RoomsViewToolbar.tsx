import { Printer } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ToolbarSelectTrigger } from "@/components/molecules/ToolbarSelectTrigger"
import { ViewToggleGroup, ViewToggleGroupItem } from "@/components/molecules/ViewToggleGroup"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem } from "@/components/ui/select"
import { termDatesLine } from "@/lib/term-label"
import { cn } from "@/lib/utils"

import { roomsViews, type RoomsView } from "@/features/events/lib/rooms-search"

const viewLabels = {
  assignment: "roomOverview.viewAssignment",
  overview: "roomOverview.viewOverview",
  wishes: "roomOverview.viewWishes",
  requests: "roomOverview.viewRequests",
  nightly: "roomOverview.viewNightly",
} as const

export type RoomsViewToolbarProps = {
  view: RoomsView
  onSelectView: (view: RoomsView) => void
  selectedTermId?: string
  terms: { id: string; name: string | null; startsOn: string; endsOn: string }[]
  onSelectTerm: (termId: string) => void
  wishCount: number
  isPrintDisabled?: boolean
}

// Figma (Design system v2): Rozřazování · přepínač pohledů a tisk · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28222-12992 (360 px: 28222-13324)
// Figma (Design system v2): Přepínač pohledů Ubytování · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28345-25190 (360 px: 28345-25541)
// Figma (Design system v2): Přání bez tisku · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28352-32472 (360 px: 28352-32649)
export function RoomsViewToolbar({
  view,
  onSelectView,
  selectedTermId,
  terms,
  onSelectTerm,
  wishCount,
  isPrintDisabled,
}: RoomsViewToolbarProps) {
  const { t } = useTranslation("events")
  const hasCompactPrint = view === "assignment" || view === "overview" || view === "nightly"
  const printLabel = t("roomOverview.print")
  return (
    <div
      className={cn(
        "gap-3 print:hidden",
        hasCompactPrint ? "grid grid-cols-[minmax(0,1fr)_auto] items-center" : "flex flex-col",
      )}
    >
      <div
        className={cn(
          hasCompactPrint ? "contents" : "flex flex-col gap-3 lg:flex-row lg:items-center",
        )}
      >
        <ViewToggleGroup
          className={cn(
            "lg:[&_[role=radiogroup]]:max-w-full",
            hasCompactPrint ? "col-span-2 lg:col-span-1" : "lg:flex-[1_1_36rem]",
          )}
          isGrid
          aria-label={t("roomOverview.views")}
          value={view}
          onValueChange={(next) => {
            const selectedView = roomsViews.find((item) => item === next)
            if (selectedView) onSelectView(selectedView)
          }}
        >
          {roomsViews.map((item) => (
            <ViewToggleGroupItem
              key={item}
              value={item}
              className="lg:min-h-control lg:shrink lg:py-0 lg:whitespace-normal lg:max-2xl:px-2"
            >
              {t(viewLabels[item])}
              {item === "wishes" && wishCount > 0 ? (
                <Badge className="min-w-5 bg-brand-warm px-1 py-0 text-xs text-brand-warm-foreground tabular-nums">
                  <span aria-hidden>{wishCount}</span>
                  <span className="sr-only">
                    {t("roomWishes.showUnfulfilled", { count: wishCount })}
                  </span>
                </Badge>
              ) : null}
            </ViewToggleGroupItem>
          ))}
        </ViewToggleGroup>
        {isPrintDisabled !== undefined ? (
          <Button
            variant="outline"
            size="lg"
            className={cn(
              "max-xl:w-11 max-xl:px-0",
              hasCompactPrint
                ? "col-start-2 row-start-2 justify-self-end lg:row-start-1"
                : "lg:ml-auto",
            )}
            aria-label={printLabel}
            tooltip={printLabel}
            tooltipClassName="xl:hidden"
            disabled={isPrintDisabled}
            onClick={() => window.print()}
          >
            <Printer aria-hidden />
            <span className="max-xl:sr-only">{printLabel}</span>
          </Button>
        ) : null}
      </div>
      {selectedTermId ? (
        <Select
          value={selectedTermId}
          onValueChange={onSelectTerm}
        >
          <ToolbarSelectTrigger
            label={t("rooms.termLabel")}
            className={cn(hasCompactPrint && "col-start-1 row-start-2")}
          />
          <SelectContent>
            {terms.map((item) => (
              <SelectItem
                key={item.id}
                value={item.id}
              >
                {termDatesLine(item)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : null}
    </div>
  )
}
