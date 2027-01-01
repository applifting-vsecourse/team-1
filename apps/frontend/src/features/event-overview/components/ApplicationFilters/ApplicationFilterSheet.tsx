import { SlidersHorizontal, X } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet"

import { ApplicationFilterFields } from "@/features/event-overview/components/ApplicationFilters/ApplicationFilterFields"
import { useFilterSheet } from "@/features/event-overview/components/ApplicationFilters/hooks/useFilterSheet"
import type { FilterOption } from "@/features/event-overview/components/ApplicationFilters/lib/application-filters"
import type { ApplicationsSearch } from "@/features/event-overview/lib/applications-search"

/** The filters below `lg`: an icon button with the number of the applied ones and a bottom sheet. */
export function ApplicationFilterSheet({
  options,
  filters,
  activeCount,
  canClear,
  onChange,
  onClear,
}: {
  options: FilterOption[]
  filters: ApplicationsSearch
  activeCount: number
  canClear: boolean
  onChange: (filters: ApplicationsSearch) => void
  onClear: () => void
}) {
  const { t } = useTranslation("eventOverview")
  const { isOpen, setIsOpen } = useFilterSheet()
  return (
    <Sheet
      open={isOpen}
      onOpenChange={setIsOpen}
    >
      <SheetTrigger asChild>
        {/* The same icon button with the orange count pill as the events list (DESIGN.md, list filters on a phone). */}
        <Button
          variant="outline"
          size="icon-lg"
          aria-label={
            activeCount > 0
              ? t("applications.filtersCount", { count: activeCount })
              : t("applications.filters")
          }
          className="relative shrink-0 lg:hidden"
        >
          <SlidersHorizontal aria-hidden />
          {activeCount > 0 ? (
            <span
              aria-hidden="true"
              className="absolute -top-2 -right-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-warm px-1.5 text-xs font-semibold text-brand-warm-foreground"
            >
              {activeCount}
            </span>
          ) : null}
        </Button>
      </SheetTrigger>
      <SheetContent
        side="bottom"
        aria-modal="true"
        showCloseButton={false}
        aria-describedby={undefined}
        className="max-h-dvh gap-6 overflow-y-auto px-4 py-6"
      >
        <div className="flex items-center justify-between">
          <SheetTitle className="text-lg">{t("applications.filters")}</SheetTitle>
          <SheetClose asChild>
            <Button
              variant="ghost"
              size="icon-lg"
              aria-label={t("applications.closeFilters")}
            >
              <X
                className="size-5"
                aria-hidden="true"
              />
            </Button>
          </SheetClose>
        </div>
        <ApplicationFilterFields
          options={options}
          filters={filters}
          onChange={onChange}
          idPrefix="mobile"
        />
        <Button
          variant="ghost"
          size="lg"
          disabled={!canClear}
          onClick={onClear}
        >
          {t("applications.clear")}
        </Button>
        <SheetClose asChild>
          <Button size="lg">{t("applications.showApplications")}</Button>
        </SheetClose>
      </SheetContent>
    </Sheet>
  )
}
