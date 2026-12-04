import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { useEarlierSave } from "@/hooks/useEarlierSave"
import { useLeftForm } from "@/hooks/useLeftForm"
import { i18n } from "@/i18n"
import { translatedErrorMessage } from "@/lib/api-client"
import { notify } from "@/lib/notify"
import { eventKeys, participantKeys } from "@/lib/queryKeys"

import { ownMealsQueryOptions, saveOwnMeals, type OwnMeals } from "@/features/meals/api/meals"

import { MealSelectionFields, useMealDraft } from "./MealSelectionFields"

/** The meal restrictions of the participant of one application: ticked options and allergies. */
// Figma (Design system v2): US-64 / Upravit stravování / Desktop · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=20697-16009 (360 px: node-id=20697-16148)
export function ParticipantMeals({
  applicationId,
  onClose,
}: {
  applicationId: string
  onClose: () => Promise<void>
}) {
  const { t } = useTranslation("meals")
  const { data, isPending, error, refetch } = useQuery(ownMealsQueryOptions(applicationId))
  const isEarlierSaveRunning = useEarlierSave(ownMealsQueryOptions(applicationId).queryKey)

  if (isPending || isEarlierSaveRunning) return <LoadingState />
  // A failed background refetch keeps the form: its draft and a running save belong to it.
  if (!data) {
    return (
      <ErrorState
        title={t("own.pageTitle")}
        error={error}
        onRetry={() => void refetch()}
      />
    )
  }
  return (
    <MealsForm
      applicationId={applicationId}
      meals={data}
      onClose={onClose}
    />
  )
}

function MealsForm({
  applicationId,
  meals,
  onClose,
}: {
  applicationId: string
  meals: OwnMeals
  onClose: () => Promise<void>
}) {
  const { t } = useTranslation("meals")
  const client = useQueryClient()
  const draft = useMealDraft(meals)
  const { formRef, hasLeft } = useLeftForm()
  const mutation = useMutation({
    mutationKey: ownMealsQueryOptions(applicationId).queryKey,
    mutationFn: () => saveOwnMeals(applicationId, draft.values),
    onSuccess: async (saved) => {
      client.setQueryData(ownMealsQueryOptions(applicationId).queryKey, saved)
      // The overview of the application shows the meals step as done (US-149).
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
      <p className="text-sm text-muted-foreground">
        {meals.firstName} {meals.lastName} · {meals.eventName}
      </p>
      <h3 className="text-base font-semibold">{t("own.restrictions")}</h3>
      {/* After the last term that is not cancelled the meals cannot be changed (D-192). */}
      <fieldset
        disabled={!meals.editable || mutation.isPending}
        className="flex min-w-0 flex-col gap-4"
      >
        <MealSelectionFields
          draft={draft}
          noneLabel={t("own.noRestrictions")}
        />
      </fieldset>
      {mutation.error ? (
        <Alert variant="destructive">
          <AlertDescription>{mutation.error.message}</AlertDescription>
        </Alert>
      ) : null}
      {meals.editable ? (
        <PendingButton
          isPending={mutation.isPending}
          type="submit"
          size="lg"
          className="w-full sm:w-auto sm:self-start"
        >
          {t("own.save")}
        </PendingButton>
      ) : (
        <p className="text-sm text-muted-foreground">{t("own.closed")}</p>
      )}
    </form>
  )
}
