import { createFileRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { BackLink } from "@/components/atoms/BackLink"
import { Seo } from "@/components/atoms/Seo"

import { MealOptionsEditor } from "@/features/meals/components/MealOptionsEditor/MealOptionsEditor"

export const Route = createFileRoute("/organizer/_app/events/$eventId/meals_/options")({
  component: EventMealOptionsPage,
})

// The meal restrictions the event offers on the application. A sub-page of Stravování:
// under the event header, „← Zpět na souhrn“ above the visible H2, like the bank statement upload.
function EventMealOptionsPage() {
  const { t } = useTranslation("meals")
  const { eventId } = Route.useParams()

  return (
    <section className="flex flex-col gap-6">
      <Seo title={t("options.title")} />
      <div className="flex flex-col gap-3">
        <BackLink
          to={ROUTES.organizer.eventMeals}
          params={{ eventId }}
        >
          {t("options.back")}
        </BackLink>
        <h2 className="text-2xl font-bold tracking-tight wrap-anywhere">{t("options.title")}</h2>
      </div>
      <MealOptionsEditor eventId={eventId} />
    </section>
  )
}
