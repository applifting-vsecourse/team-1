import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"

import { mealScheduleQueryOptions } from "@/features/meals/api/meals"
import { ScheduledMealList } from "@/features/meals/components/MealScheduleEditor/ScheduledMealList"
import { TermBoundsList } from "@/features/meals/components/MealScheduleEditor/TermBoundsList"

// Figma (Design system v2): #805 / Jídla a termíny akce · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27814-5510 (mobile 27814-5721).
export function MealScheduleEditor({ eventId }: { eventId: string }) {
  const { t } = useTranslation("meals")
  const query = useQuery(mealScheduleQueryOptions(eventId))
  if (query.isPending) return <LoadingState />
  if (query.error) {
    return (
      <ErrorState
        title={t("schedule.view")}
        error={query.error}
        onRetry={() => void query.refetch()}
      />
    )
  }

  const schedule = query.data
  return (
    <div className="space-y-6 print:hidden">
      <ScheduledMealList
        eventId={eventId}
        meals={schedule.meals}
      />
      <TermBoundsList
        eventId={eventId}
        schedule={schedule}
      />
    </div>
  )
}
