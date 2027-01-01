import { useTranslation } from "react-i18next"

import { HelpTooltipContent } from "@/components/atoms/HelpTooltipContent"
import { Label } from "@/components/ui/label"
import { Tooltip, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"

import { ApplicationFilterSelect } from "@/features/event-overview/components/ApplicationFilters/ApplicationFilterSelect"
import type { FilterOption } from "@/features/event-overview/components/ApplicationFilters/lib/application-filters"
import type { ApplicationsSearch } from "@/features/event-overview/lib/applications-search"

/** The fields of the filters: in the toolbar from `lg`, in the bottom sheet below it. */
export function ApplicationFilterFields({
  options,
  filters,
  onChange,
  idPrefix,
}: {
  options: FilterOption[]
  filters: ApplicationsSearch
  onChange: (filters: ApplicationsSearch) => void
  idPrefix: "desktop" | "mobile"
}) {
  const { t } = useTranslation("eventOverview")
  const isSheet = idPrefix === "mobile"
  return options.map((option) => {
    const id = `${idPrefix}-filter-${option.key}`
    const select = (
      <ApplicationFilterSelect
        id={id}
        option={option}
        value={filters[option.key]}
        isSheet={isSheet}
        onChange={(value) =>
          onChange({
            ...filters,
            [option.key]: value,
            // A changed status leaves the free-bed filter of the overview card (it fits waitlisted only).
            ...(option.key === "status" ? { waitlist: undefined } : {}),
          })
        }
      />
    )
    return (
      <div
        key={option.key}
        className="flex min-w-0 flex-col gap-2"
      >
        {isSheet ? <Label htmlFor={id}>{option.label}</Label> : null}
        {option.isLocked ? (
          // A disabled control gets no pointer events, so the tooltip hangs on a wrapper.
          <TooltipProvider>
            {isSheet ? (
              select
            ) : (
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className="block">{select}</span>
                </TooltipTrigger>
                <HelpTooltipContent isLong>{t("applications.statusLocked")}</HelpTooltipContent>
              </Tooltip>
            )}
            <span
              id={`${id}-locked`}
              className={isSheet ? "text-sm text-muted-foreground" : "sr-only"}
            >
              {t("applications.statusLocked")}
            </span>
          </TooltipProvider>
        ) : (
          select
        )}
      </div>
    )
  })
}
