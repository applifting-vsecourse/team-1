import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { translatedErrorMessage } from "@/lib/api-client"
import { notify } from "@/lib/notify"
import { eventKeys } from "@/lib/queryKeys"

import {
  changeRegistrationPause,
  type RegistrationPauseAction,
} from "@/features/events/api/registration-pause"

export function useRegistrationPause(eventId: string) {
  const { t } = useTranslation("events")
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (action: RegistrationPauseAction) => changeRegistrationPause(eventId, action),
    onSuccess: async (_result, { isPaused }) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: eventKeys.detail(eventId), exact: true }),
        queryClient.invalidateQueries({ queryKey: eventKeys.all(), exact: true }),
      ])
      notify.success(
        t(isPaused ? "registrationPause.pausedToast" : "registrationPause.resumedToast"),
      )
    },
    onError: (error, { isPaused }) => {
      if (!isPaused) {
        notify.error(t("registrationPause.resumeFailed"), translatedErrorMessage(error))
      }
    },
  })
}
