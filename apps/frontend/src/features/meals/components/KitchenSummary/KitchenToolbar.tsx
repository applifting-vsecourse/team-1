import type { ReactNode } from "react"
import { Printer } from "lucide-react"
import { useTranslation } from "react-i18next"

import { SectionActions, sectionMenuItemClassName } from "@/components/molecules/SectionActions"
import { ViewToggleGroup, ViewToggleGroupItem } from "@/components/molecules/ViewToggleGroup"
import { Button } from "@/components/ui/button"
import { DropdownMenuItem } from "@/components/ui/dropdown-menu"

import { MealOptionsLink } from "@/features/meals/components/KitchenSummary/MealOptionsLink"
import { AddScheduledMeal } from "@/features/meals/components/MealScheduleEditor/AddScheduledMeal"

type KitchenToolbarProps = {
  eventId: string
  view: string
  onViewChange: (view: string) => void
  /** The export and the print are offered only for a summary that is loaded. */
  exportButton?: ReactNode
  onPrint?: () => void
}

/** The views of the kitchen page and the actions of the chosen one. */
export function KitchenToolbar({
  eventId,
  view,
  onViewChange,
  exportButton,
  onPrint,
}: KitchenToolbarProps) {
  const { t } = useTranslation("meals")

  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center print:hidden">
      <ViewToggleGroup
        isGrid
        aria-label={t("kitchen.viewLabel")}
        value={view}
        onValueChange={onViewChange}
      >
        <ViewToggleGroupItem value="summary">{t("kitchen.summaryView")}</ViewToggleGroupItem>
        <ViewToggleGroupItem value="schedule">{t("schedule.view")}</ViewToggleGroupItem>
        <ViewToggleGroupItem value="edit">{t("edit.view")}</ViewToggleGroupItem>
      </ViewToggleGroup>
      {view === "schedule" ? (
        <SectionActions primary={<AddScheduledMeal eventId={eventId} />} />
      ) : (
        <SectionActions
          className="max-lg:[&_button[data-size=lg]]:px-1 max-lg:[&_button[data-size=lg]]:whitespace-normal"
          pinnedSecondary={exportButton}
          secondary={
            <Button
              asChild
              variant="outline"
              size="lg"
            >
              <MealOptionsLink eventId={eventId} />
            </Button>
          }
          menu={
            <DropdownMenuItem
              asChild
              className={sectionMenuItemClassName}
            >
              <MealOptionsLink eventId={eventId} />
            </DropdownMenuItem>
          }
          primary={
            onPrint ? (
              <Button
                size="lg"
                variant="outline"
                onClick={onPrint}
              >
                <Printer aria-hidden />
                {t("kitchen.print")}
              </Button>
            ) : undefined
          }
        />
      )}
    </div>
  )
}
