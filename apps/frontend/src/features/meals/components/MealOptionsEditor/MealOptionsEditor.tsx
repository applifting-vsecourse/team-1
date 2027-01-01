import { useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"

import { mealOptionsQueryOptions } from "@/features/meals/api/meals"
import { MealOptionsForm } from "@/features/meals/components/MealOptionsEditor/MealOptionsForm"

/** The meal restrictions an event offers on the application, defined by the organizer. */
// Figma v2: US-64 Upravit varianty stravy · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=20719-62231 (mobile 20719-62373)
// Unlike the frames there is no preview card: the card takes the full width and both buttons share a row.
export function MealOptionsEditor({ eventId }: { eventId: string }) {
  const { t } = useTranslation("meals")
  const { data, isPending, error, refetch } = useQuery(mealOptionsQueryOptions(eventId))

  if (isPending) return <LoadingState />
  if (error) {
    return (
      <ErrorState
        title={t("options.title")}
        error={error}
        onRetry={() => void refetch()}
      />
    )
  }
  return (
    <MealOptionsForm
      eventId={eventId}
      options={data}
    />
  )
}
