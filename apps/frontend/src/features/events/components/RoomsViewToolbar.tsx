import { useTranslation } from "react-i18next"

import { ToolbarSelectTrigger } from "@/components/molecules/ToolbarSelectTrigger"
import { ViewToggleGroup, ViewToggleGroupItem } from "@/components/molecules/ViewToggleGroup"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem } from "@/components/ui/select"
import { termDatesLine } from "@/lib/term-label"

import { roomsViews, type RoomsView } from "@/features/events/lib/rooms-search"

import { RoomsToolbarActions, type RoomsToolbarActionsProps } from "./RoomsToolbarActions"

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
  actions?: RoomsToolbarActionsProps
}

// Figma: Přepínač pohledů Ubytování · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28345-25190 (360 px: 28345-25541)
export function RoomsViewToolbar({
  view,
  onSelectView,
  selectedTermId,
  terms,
  onSelectTerm,
  wishCount,
  actions,
}: RoomsViewToolbarProps) {
  const { t } = useTranslation("events")
  return (
    <div className="flex flex-col gap-3 print:hidden">
      <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center">
        <ViewToggleGroup
          isGrid
          className="lg:flex-[1_1_36rem] lg:[&_[role=radiogroup]]:max-w-full"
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
        {actions ? <RoomsToolbarActions {...actions} /> : null}
      </div>
      {selectedTermId ? (
        <Select
          value={selectedTermId}
          onValueChange={onSelectTerm}
        >
          <ToolbarSelectTrigger
            label={t("rooms.termLabel")}
            className="print:hidden"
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
