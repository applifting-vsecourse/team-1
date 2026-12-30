import { useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { notify } from "@/lib/notify"
import { eventKeys, participantKeys } from "@/lib/queryKeys"

import { ownMealsQueryOptions, saveOwnMeals } from "@/features/meals/api/meals"

export function useDeclineMealRestriction(applicationId: string) {
  const { t } = useTranslation("meals")
  const client = useQueryClient()
  return async () => {
    const saved = await saveOwnMeals(applicationId, {
      optionIds: [],
      allergies: "",
      specialRequest: "",
      noRestrictions: true,
    })
    client.setQueryData(ownMealsQueryOptions(applicationId).queryKey, saved)
    notify.success(t("own.saved"))
    await Promise.all([
      client.invalidateQueries({ queryKey: participantKeys.application(applicationId) }),
      client.invalidateQueries({ queryKey: eventKeys.all() }),
    ])
  }
}
