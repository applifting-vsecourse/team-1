import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { DialogFooter } from "@/components/ui/dialog"
import { useLeftForm } from "@/hooks/useLeftForm"
import { i18n } from "@/i18n"
import { translatedErrorMessage } from "@/lib/api-client"
import { notify } from "@/lib/notify"
import { eventKeys, participantKeys } from "@/lib/queryKeys"

import { ownMealsQueryOptions, saveOwnMeals, type OwnMeals } from "@/features/meals/api/meals"
import { MealSelectionFields, useMealDraft } from "@/features/meals/components/MealSelectionFields"

export function MealsForm({
  applicationId,
  meals,
  onClose,
  onBack,
}: {
  applicationId: string
  meals: OwnMeals
  onClose: () => Promise<void>
  onBack?: () => void
}) {
  const { t } = useTranslation(["meals", "common"])
  const client = useQueryClient()
  const draft = useMealDraft(onBack ? { ...meals, noRestrictions: false } : meals)
  const { formRef, hasLeft } = useLeftForm()
  const mutation = useMutation({
    mutationKey: ownMealsQueryOptions(applicationId).queryKey,
    mutationFn: () => saveOwnMeals(applicationId, draft.values),
    onSuccess: async (saved) => {
      client.setQueryData(ownMealsQueryOptions(applicationId).queryKey, saved)
      // The overview of the application shows the meals step as done.
      void client.invalidateQueries({ queryKey: participantKeys.application(applicationId) })
      void client.invalidateQueries({ queryKey: eventKeys.all() })
      notify.success(i18n.t("meals:own.saved"))
      // Browser Back during the save: don't pull the applicant off the screen they went to.
      if (!hasLeft()) await onClose()
    },
    onError: (error) => {
      // The alert of a form that was left cannot show the error.
      // `t` keeps the language of the last render, and a left form renders no more.
      if (hasLeft()) notify.error(i18n.t("meals:own.saveFailed"), translatedErrorMessage(error))
    },
  })

  return (
    <form
      ref={formRef}
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        if (meals.editable && !mutation.isPending) mutation.mutate()
      }}
    >
      {onBack ? null : (
        <p className="text-sm text-muted-foreground">
          {meals.firstName} {meals.lastName} · {meals.eventName}
        </p>
      )}
      <h3 className="text-base font-semibold">{t("own.restrictions")}</h3>
      {/* After the last term that is not cancelled the meals cannot be changed (D-192). */}
      <fieldset
        disabled={!meals.editable || mutation.isPending}
        className="flex min-w-0 flex-col gap-4"
      >
        <MealSelectionFields
          draft={draft}
          noneLabel={onBack ? undefined : t("own.noRestrictions")}
        />
      </fieldset>
      {mutation.error ? (
        <Alert variant="destructive">
          <AlertDescription>{mutation.error.message}</AlertDescription>
        </Alert>
      ) : null}
      {meals.editable ? (
        <DialogFooter className={onBack ? "sm:*:flex-none" : "sm:justify-start sm:*:flex-none"}>
          {onBack ? (
            <Button
              type="button"
              variant="outline"
              size="lg"
              disabled={mutation.isPending}
              onClick={onBack}
            >
              {t("common:dialogStep.back")}
            </Button>
          ) : null}
          <PendingButton
            isPending={mutation.isPending}
            type="submit"
            size="lg"
          >
            {t("own.save")}
          </PendingButton>
        </DialogFooter>
      ) : (
        <p className="text-sm text-muted-foreground">{t("own.closed")}</p>
      )}
    </form>
  )
}
