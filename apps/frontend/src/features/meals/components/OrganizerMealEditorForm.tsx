import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { DialogFooter } from "@/components/ui/dialog"
import { notify } from "@/lib/notify"
import { eventOverviewKeys, participantKeys } from "@/lib/queryKeys"

import {
  mealKeys,
  organizerMealsQueryOptions,
  saveOrganizerMeals,
  type OrganizerMeals,
} from "@/features/meals/api/meals"

import { MealSelectionFields, useMealDraft } from "./MealSelectionFields"

export function OrganizerMealEditorForm({
  eventId,
  meals,
  onClose,
  onSaving,
}: {
  eventId: string
  meals: OrganizerMeals
  onClose: () => void
  onSaving: (isSaving: boolean) => void
}) {
  const { t } = useTranslation("meals")
  const client = useQueryClient()
  const draft = useMealDraft(meals)
  const mutation = useMutation({
    mutationFn: () => saveOrganizerMeals(eventId, meals.applicationId, draft.values),
    onMutate: () => onSaving(true),
    onSuccess: (saved) => {
      client.setQueryData(organizerMealsQueryOptions(eventId, meals.applicationId).queryKey, saved)
      // Not the restrictions just saved: refetching them would log a view of what the organizer wrote.
      void client.invalidateQueries({
        queryKey: mealKeys.event(eventId),
        predicate: (query) => query.queryKey[query.queryKey.length - 2] !== "application",
      })
      void client.invalidateQueries({
        queryKey: participantKeys.application(meals.applicationId),
      })
      void client.invalidateQueries({
        queryKey: eventOverviewKeys.healthAccessLog(meals.applicationId),
      })
      notify.success(t("own.saved"))
      onClose()
    },
    onSettled: () => onSaving(false),
  })
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        if (!mutation.isPending) mutation.mutate()
      }}
    >
      <fieldset
        className="grid min-w-0 gap-3"
        disabled={mutation.isPending}
      >
        <MealSelectionFields
          draft={draft}
          noneLabel={t("edit.none")}
        />
      </fieldset>
      {mutation.error && (
        <Alert variant="destructive">
          <AlertDescription>{mutation.error.message}</AlertDescription>
        </Alert>
      )}
      <DialogFooter>
        <Button
          type="button"
          variant="ghost"
          disabled={mutation.isPending}
          onClick={onClose}
        >
          {t("edit.cancel")}
        </Button>
        <PendingButton
          isPending={mutation.isPending}
          type="submit"
        >
          {t("own.save")}
        </PendingButton>
      </DialogFooter>
    </form>
  )
}
