import { FilterX } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

import type { ApplicationsView } from "@/features/event-overview/lib/applications-view"

export function ApplicationsEmpty({
  view,
  onClear,
}: {
  view: ApplicationsView
  onClear: () => void
}) {
  const { t } = useTranslation("eventOverview")
  const { isQueue, hasFilters, hasRemovableFilters } = view
  return (
    <div className="flex flex-col items-start gap-4 py-6">
      <p className="text-sm text-muted-foreground">
        {isQueue && !hasRemovableFilters
          ? t("queue.empty")
          : t(hasFilters ? "applications.empty" : "applications.noApplications")}
      </p>
      {hasRemovableFilters && (
        <Button
          variant="secondary"
          size="lg"
          className="h-auto min-h-control cursor-pointer border border-border whitespace-normal transition-colors hover:border-input hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent active:border-primary active:bg-accent/80"
          onClick={onClear}
        >
          <FilterX
            className="size-4 shrink-0"
            aria-hidden="true"
          />
          {t("applications.clearSearchAndFilters")}
        </Button>
      )}
    </div>
  )
}
