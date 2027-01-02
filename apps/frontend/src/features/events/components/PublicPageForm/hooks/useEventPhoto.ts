import { useState } from "react"
import { useMutation, useQuery } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { notify } from "@/lib/notify"

import {
  deleteEventPhoto,
  eventPhotoQueryOptions,
  uploadEventPhoto,
  type OrganizerEvent,
} from "@/features/events/api/events"
import { photoProblem } from "@/features/events/components/PublicPageForm/lib/public-page"

/** The photo of the event: its preview, and sending or removing it at once. */
export function useEventPhoto(event: OrganizerEvent, onChanged: () => Promise<unknown>) {
  const { t } = useTranslation("events")
  const [uploadFraction, setUploadFraction] = useState<number | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)
  const { data: photo } = useQuery(eventPhotoQueryOptions(event.id, event.photoFileName !== null))

  const upload = useMutation({
    mutationFn: (file: File) => uploadEventPhoto(event.id, file, setUploadFraction),
    onMutate: () => setUploadFraction(undefined),
    onSuccess: async () => {
      setError(null)
      notify.success(t("publicPage.upload.doneTitle"))
      await onChanged()
    },
    onError: (failure) => setError(failure.message),
  })
  const remove = useMutation({
    mutationFn: () => deleteEventPhoto(event.id),
    onSuccess: async () => {
      setError(null)
      notify.success(t("publicPage.upload.removed"))
      await onChanged()
    },
    onError: (failure) => setError(failure.message),
  })

  return {
    url: event.photoFileName ? (photo ?? null) : null,
    uploadFraction,
    isUploading: upload.isPending,
    isRemoving: remove.isPending,
    error,
    clearError: () => setError(null),
    select: (file: File) => {
      const problem = photoProblem(file)
      if (problem) setError(t(`publicPage.upload.${problem}`))
      else upload.mutate(file)
    },
    remove: () => remove.mutate(),
  }
}
