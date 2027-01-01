import { Plus } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

import { MealDialog } from "@/features/meals/components/MealScheduleEditor/MealDialog"

export function AddScheduledMeal({ eventId }: { eventId: string }) {
  const { t } = useTranslation("meals")
  return (
    <MealDialog
      eventId={eventId}
      trigger={
        <Button size="lg">
          <Plus />
          {t("schedule.add")}
        </Button>
      }
    />
  )
}
