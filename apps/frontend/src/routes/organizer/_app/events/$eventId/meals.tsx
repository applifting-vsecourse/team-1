import { useQuery } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { Seo } from "@/components/atoms/Seo"

import { eventQueryOptions } from "@/features/events/api/events"
import { KitchenSummary } from "@/features/meals/components/KitchenSummary/KitchenSummary"

export const Route = createFileRoute("/organizer/_app/events/$eventId/meals")({
  validateSearch: z.object({
    termId: z.string().optional().catch(undefined),
    mealView: z.enum(["summary", "schedule", "edit"]).optional().catch(undefined),
    grouping: z.enum(["participant", "category"]).optional().catch(undefined),
    diet: z.enum(["all", "missing", "none", "restricted"]).optional().catch(undefined),
    q: z.string().optional().catch(undefined),
  }),
  component: EventMealsPage,
})

// Meal counts and allergies per term for the kitchen.
function EventMealsPage() {
  const { t } = useTranslation("meals")
  const { eventId } = Route.useParams()
  const { data: event } = useQuery(eventQueryOptions(eventId))

  return (
    <>
      <Seo title={t("kitchen.title")} />
      <KitchenSummary
        eventId={eventId}
        eventName={event?.name ?? ""}
      />
    </>
  )
}
