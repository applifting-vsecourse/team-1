import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Pencil } from "lucide-react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { notify } from "@/lib/notify"
import { eventOverviewKeys, participantKeys } from "@/lib/queryKeys"

import {
  mealKeys,
  organizerMealsQueryOptions,
  saveOrganizerMeals,
  type OrganizerMeals,
  type OrganizerMealState,
} from "@/features/meals/api/meals"
import { useRevealedMeals } from "@/features/meals/hooks/useRevealedMeals"

import { MealSelectionFields, useMealDraft } from "./MealSelectionFields"

// Figma: Úprava stravování · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27267-3504 (mobile 27267-3543).
export function OrganizerMealEditor({
  eventId,
  meals,
  isRevealedByRow = false,
}: {
  eventId: string
  /** With the restrictions (a list of people), or only the state: then they are read when the dialog opens. */
  meals: OrganizerMeals | OrganizerMealState
  /** The row above the editor shows the restrictions it has just read; the editor reuses them. */
  isRevealedByRow?: boolean
}) {
  const { t } = useTranslation("meals")
  const [isOpen, setIsOpen] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const label = t("edit.forPerson", { name: `${meals.firstName} ${meals.lastName}` })
  if (!meals.editable) return null
  return (
    <Dialog
      open={isOpen}
      onOpenChange={(isNextOpen) => {
        if (!isSaving) setIsOpen(isNextOpen)
      }}
    >
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="size-control shrink-0"
          title={label}
          aria-label={label}
        >
          <Pencil aria-hidden />
        </Button>
      </DialogTrigger>
      {isOpen && (
        <DialogContent
          className="max-h-[90dvh] overflow-y-auto sm:max-w-130"
          showCloseButton={!isSaving}
        >
          <DialogHeader>
            <DialogTitle>{t("edit.title")}</DialogTitle>
            <DialogDescription>
              {meals.firstName} {meals.lastName}
            </DialogDescription>
          </DialogHeader>
          {"options" in meals ? (
            <EditorForm
              eventId={eventId}
              meals={meals}
              onClose={() => setIsOpen(false)}
              onSaving={setIsSaving}
            />
          ) : (
            <LoadedEditorForm
              eventId={eventId}
              applicationId={meals.applicationId}
              shouldReuse={isRevealedByRow}
              onClose={() => setIsOpen(false)}
              onSaving={setIsSaving}
            />
          )}
        </DialogContent>
      )}
    </Dialog>
  )
}

/** Reads the restrictions for the form; an opened row has just read them, so those are reused, otherwise it reads (and logs) again. */
function LoadedEditorForm({
  eventId,
  applicationId,
  shouldReuse,
  onClose,
  onSaving,
}: {
  eventId: string
  applicationId: string
  shouldReuse: boolean
  onClose: () => void
  onSaving: (isSaving: boolean) => void
}) {
  const { t } = useTranslation("meals")
  const { data, error, refetch } = useRevealedMeals(eventId, applicationId, {
    isEnabled: true,
    shouldReuse,
  })
  if (error) {
    return (
      <ErrorState
        title={t("own.pageTitle")}
        error={error}
        onRetry={() => void refetch()}
      />
    )
  }
  if (!data) return <LoadingState />
  return (
    <EditorForm
      eventId={eventId}
      meals={data}
      onClose={onClose}
      onSaving={onSaving}
    />
  )
}

function EditorForm({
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
