import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { notify } from "@/lib/notify"
import { eventKeys } from "@/lib/queryKeys"

import { savePublicPage, type OrganizerEvent } from "@/features/events/api/events"
import { useEventPhoto } from "@/features/events/components/PublicPageForm/hooks/useEventPhoto"
import { usePublicPageValues } from "@/features/events/components/PublicPageForm/hooks/usePublicPageValues"
import { validatePublicPage } from "@/features/events/components/PublicPageForm/lib/public-page"

/** The values of the public page, their saving and whether the section is open. */
export function usePublicPageForm(event: OrganizerEvent) {
  const { t } = useTranslation("events")
  const queryClient = useQueryClient()
  const [openSection, setOpenSection] = useState("")
  const { values, changes, isDirty, change, acceptSaved, reset } = usePublicPageValues(event)
  const [hasSubmitted, setHasSubmitted] = useState(false)
  // Errors show after the first try to save and then follow the fields as they are fixed.
  const errors = hasSubmitted ? validatePublicPage(values) : {}

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: eventKeys.detail(event.id) }),
      queryClient.invalidateQueries({ queryKey: eventKeys.all() }),
    ])

  const photo = useEventPhoto(event, refresh)
  const save = useMutation({
    mutationFn: () => savePublicPage(event.id, changes),
    onSuccess: async (saved) => {
      // Started terms outrank every other reason the event is not in the catalog (D-284).
      if (saved.allTermsStarted) {
        notify.success(t("publicPage.saved"), t("publicPage.allTermsStarted"))
      } else {
        notify.success(t("publicPage.saved"))
      }
      acceptSaved(saved)
      setHasSubmitted(false)
      setOpenSection("")
      await refresh()
    },
  })

  const submit = () => {
    setHasSubmitted(true)
    if (Object.keys(validatePublicPage(values)).length === 0) save.mutate()
  }
  const cancel = () => {
    reset()
    setHasSubmitted(false)
    photo.clearError()
    save.reset()
    setOpenSection("")
  }

  return {
    openSection,
    setOpenSection,
    values,
    errors,
    isDirty,
    change,
    photo,
    save,
    submit,
    cancel,
  }
}
