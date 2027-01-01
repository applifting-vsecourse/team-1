import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"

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
import { healthFormState } from "@/features/health/lib/health-form"

/** The draft of the participant's health form and its saving. */
export function useHealthForm({
  applicationId,
  health,
  onClose,
  isInDialog,
}: {
  applicationId: string
  health: Health
  onClose: () => Promise<void>
  /** A step of the task dialog, which has already asked about „no restriction“. */
  isInDialog: boolean
}) {
  const client = useQueryClient()
  const [isEditing, setIsEditing] = useState(false)
  const [note, setNote] = useState(health.note ?? "")
  const [hasConsent, setHasConsent] = useState(health.consentAt !== null)
  const [hasNone, setHasNone] = useState(
    !isInDialog && health.noRestriction && health.note === null,
  )
  const { formRef, hasLeft } = useLeftForm()
  const state = healthFormState(health, { note, hasConsent, hasNone, isEditing })
  const { isStored } = state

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

  const submit = () => {
    if (state.canSave && !mutation.isPending) mutation.mutate()
  }
  const startChange = () => {
    setIsEditing(true)
    setNote(health.note ?? "")
    setHasConsent(false)
  }

  return {
    ...state,
    note,
    setNote,
    hasConsent,
    setHasConsent,
    hasNone,
    setHasNone,
    formRef,
    mutation,
    submit,
    startChange,
  }
}
