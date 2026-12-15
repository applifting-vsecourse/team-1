import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { TriangleAlert } from "lucide-react"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { PendingButton } from "@/components/atoms/PendingButton"
import { CheckboxRow } from "@/components/molecules/CheckboxRow"
import { ErrorState } from "@/components/molecules/ErrorState"
import { LoadingState } from "@/components/molecules/LoadingState"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { DialogFooter } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { useEarlierSave } from "@/hooks/useEarlierSave"
import { useLeftForm } from "@/hooks/useLeftForm"
import { i18n } from "@/i18n"
import { translatedErrorMessage } from "@/lib/api-client"
import { notify } from "@/lib/notify"
import { participantKeys } from "@/lib/queryKeys"

import {
  healthKeys,
  ownHealthQueryOptions,
  requestHealthChange,
  saveHealth,
  type Health,
} from "@/features/health/api/health"

/** Same limit as the API (`HEALTH_NOTE_MAX_LENGTH`). */
const NOTE_MAX_LENGTH = 2000

/**
 * The participant's health restriction: a note and the explicit consent with its processing.
 * Saving is possible only with the consent (an empty note, which removes the data, needs none).
 */
// Figma (Design system v2): #1263 Zdravotní omezení · dialog s formulářem · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28384-99278 (mobil: 28384-100543)
// Figma (Design system v2): US-68 / Před udělením souhlasu · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=21218-17181 (360 px: node-id=21218-17327)
// Figma (Design system v2): US-68 / Souhlas udělen · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=21218-17423 (360 px: node-id=21218-17559)
export function ParticipantHealthForm({
  applicationId,
  onClose,
  onBack,
}: {
  applicationId: string
  onClose: () => Promise<void>
  onBack?: () => void
}) {
  const { t } = useTranslation("health")
  const { data, isPending, error, refetch } = useQuery(ownHealthQueryOptions(applicationId))
  const isEarlierSaveRunning = useEarlierSave(ownHealthQueryOptions(applicationId).queryKey)

  if (isPending || isEarlierSaveRunning) return <LoadingState />
  // A failed background refetch keeps the form: its draft and a running save belong to it.
  if (!data) {
    return (
      <ErrorState
        title={t("errorTitle")}
        error={error}
        onRetry={() => void refetch()}
      />
    )
  }
  return (
    <HealthFields
      applicationId={applicationId}
      health={data}
      onClose={onClose}
      onBack={onBack}
    />
  )
}

function HealthFields({
  applicationId,
  health,
  onClose,
  onBack,
}: {
  applicationId: string
  health: Health
  onClose: () => Promise<void>
  onBack?: () => void
}) {
  const { t } = useTranslation(["health", "common"])
  const client = useQueryClient()
  // Filled-in data is read-only; changing it goes through a request to the organizer.
  const isStored = health.note !== null
  const [isEditing, setIsEditing] = useState(false)
  const [note, setNote] = useState(health.note ?? "")
  const [hasConsent, setHasConsent] = useState(health.consentAt !== null)
  const [hasNone, setHasNone] = useState(!onBack && health.noRestriction && !isStored)
  const { formRef, hasLeft } = useLeftForm()

  const mutation = useMutation({
    mutationKey: ownHealthQueryOptions(applicationId).queryKey,
    mutationFn: async () => {
      if (isStored) {
        await requestHealthChange(applicationId, { note, consent: hasConsent })
        return null
      }
      return saveHealth(
        applicationId,
        hasNone
          ? { note: "", consent: false, noRestriction: true }
          : { note, consent: hasConsent, noRestriction: false },
      )
    },
    onSuccess: async (saved) => {
      if (saved) client.setQueryData(ownHealthQueryOptions(applicationId).queryKey, saved)
      else {
        await client.invalidateQueries({ queryKey: ownHealthQueryOptions(applicationId).queryKey })
        setIsEditing(false)
      }
      // The overview of the application shows the health step as done.
      void client.invalidateQueries({ queryKey: participantKeys.application(applicationId) })
      void client.invalidateQueries({
        queryKey: healthKeys.organizer(applicationId),
      })
      notify.success(i18n.t(isStored ? "health:requestSent" : "health:saved"))
      // Browser Back during the save: don't pull the applicant off the screen they went to.
      if (!hasLeft()) await onClose()
    },
    onError: (error) => {
      // The alert of a form that was left cannot show the error.
      // `t` keeps the language of the last render, and a left form renders no more.
      if (hasLeft()) {
        notify.error(i18n.t("health:organizerSaveFailed"), translatedErrorMessage(error))
      }
    },
  })

  const hasNote = note.trim() !== ""
  // No first entry once every term is over; a stored note still changes through a request (D-122).
  const isClosed = !isStored && !health.editable
  // Filling it in needs the consent; clearing a stored note does not.
  const canSave = isClosed
    ? false
    : isStored
      ? isEditing && note.trim() !== health.note?.trim() && (hasNote ? hasConsent : true)
      : hasNone
        ? !health.noRestriction
        : hasNote
          ? hasConsent
          : health.noRestriction
  const isLocked = (isStored && !isEditing) || isClosed
  const pending = health.pendingRequest
  const noteId = "health-note"

  return (
    <form
      ref={formRef}
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        if (canSave && !mutation.isPending) mutation.mutate()
      }}
    >
      {onBack ? null : (
        <p className="text-sm text-muted-foreground">
          {health.firstName} {health.lastName} · {health.eventName}
        </p>
      )}
      <Alert>
        {onBack ? <TriangleAlert aria-hidden /> : null}
        <AlertTitle>{t("audienceTitle")}</AlertTitle>
        <AlertDescription>{t(onBack ? "audienceOrganization" : "audienceText")}</AlertDescription>
      </Alert>
      {onBack ? null : (
        <Button
          asChild={!mutation.isPending}
          variant="outline"
          size="lg"
          className="w-full sm:w-auto sm:self-start"
          type="button"
          disabled={mutation.isPending}
        >
          {mutation.isPending ? (
            t("goMeals")
          ) : (
            <Link
              to={ROUTES.participant.applicationMeals}
              params={{ applicationId }}
              replace
            >
              {t("goMeals")}
            </Link>
          )}
        </Button>
      )}
      {/* The task dialog already asked this question in the previous step. */}
      {isStored || onBack ? null : (
        <CheckboxRow
          id="health-none"
          label={t("noRestriction")}
          checked={hasNone}
          disabled={isClosed}
          onCheckedChange={(isChecked) => setHasNone(isChecked === true)}
        />
      )}
      <div className="flex flex-col gap-2">
        {isClosed ? <p className="text-sm text-muted-foreground">{t("closed")}</p> : null}
        <Label htmlFor={noteId}>{t("noteLabel")}</Label>
        <Textarea
          id={noteId}
          className={onBack ? "min-h-28" : "min-h-32"}
          maxLength={NOTE_MAX_LENGTH}
          readOnly={isLocked}
          disabled={hasNone}
          value={isLocked ? (health.note ?? "") : note}
          onChange={(event) => setNote(event.target.value)}
        />
      </div>
      <CheckboxRow
        id="health-consent"
        label={t("consent")}
        checked={hasConsent}
        disabled={isLocked || hasNone}
        onCheckedChange={(isChecked) => setHasConsent(isChecked === true)}
      />
      {isStored && pending ? (
        <Alert>
          <AlertTitle>{t("pendingTitle")}</AlertTitle>
          <AlertDescription>{t("pendingText")}</AlertDescription>
        </Alert>
      ) : null}
      {mutation.error ? (
        <Alert variant="destructive">
          <AlertDescription>{mutation.error.message}</AlertDescription>
        </Alert>
      ) : null}
      {!hasConsent && !isLocked && !hasNone && (
        <p className="text-sm text-muted-foreground">{t("consentHint")}</p>
      )}
      <DialogFooter
        className={onBack ? "sm:*:flex-none" : "flex-col sm:justify-start sm:*:flex-none"}
      >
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
        {isClosed ? null : isLocked ? (
          <Button
            type="button"
            size="lg"
            variant="outline"
            className="w-full sm:w-auto"
            disabled={pending !== null}
            onClick={() => {
              setIsEditing(true)
              setNote(health.note ?? "")
              setHasConsent(false)
            }}
          >
            {t("requestChange")}
          </Button>
        ) : (
          <PendingButton
            isPending={mutation.isPending}
            type="submit"
            size="lg"
            className="w-full sm:w-auto"
            disabled={!canSave || mutation.isPending}
          >
            {t(isStored ? "requestSubmit" : "save")}
          </PendingButton>
        )}
        {onBack ? null : (
          <Button
            type="button"
            variant="outline"
            size="lg"
            disabled={mutation.isPending}
            onClick={() => void onClose()}
          >
            {t("cancelChanges")}
          </Button>
        )}
      </DialogFooter>
    </form>
  )
}
