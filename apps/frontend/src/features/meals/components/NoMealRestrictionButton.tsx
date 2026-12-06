import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { notify } from "@/lib/notify"
import { eventKeys, participantKeys } from "@/lib/queryKeys"

import { ownMealsQueryOptions, saveOwnMeals } from "@/features/meals/api/meals"

/** „I have no dietary restriction“ as one click: the answer the to-do card asks for without opening the form. */
export function NoMealRestrictionButton({ applicationId }: { applicationId: string }) {
  const { t } = useTranslation("meals")
  const client = useQueryClient()
  const mutation = useMutation({
    mutationFn: () =>
      saveOwnMeals(applicationId, {
        optionIds: [],
        allergies: "",
        specialRequest: "",
        noRestrictions: true,
      }),
    onSuccess: (saved) => {
      client.setQueryData(ownMealsQueryOptions(applicationId).queryKey, saved)
      void client.invalidateQueries({ queryKey: participantKeys.application(applicationId) })
      void client.invalidateQueries({ queryKey: eventKeys.all() })
    },
    onError: () => notify.error(t("own.saveFailed")),
  })
  return (
    <PendingButton
      type="button"
      variant="outline"
      size="lg"
      isPending={mutation.isPending}
      onClick={() => mutation.mutate()}
    >
      {t("own.noRestrictions")}
    </PendingButton>
  )
}
