import { useMutation, useQueryClient } from "@tanstack/react-query"

import { apiErrorCode } from "@/lib/api-client"
import { eventKeys } from "@/lib/queryKeys"

import {
  changeRegistrationLaunch,
  type RegistrationLaunchAction,
} from "@/features/events/api/registration-launch"

export function useRegistrationLaunch(eventId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (action: RegistrationLaunchAction) => changeRegistrationLaunch(eventId, action),
    onMutate: () => queryClient.cancelQueries({ queryKey: eventKeys.detail(eventId) }),
    onSuccess: (event) => {
      queryClient.setQueryData(eventKeys.detail(eventId), event)
      void queryClient.invalidateQueries({ queryKey: eventKeys.all() })
    },
    onError: (error) => {
      const code = apiErrorCode(error)
      // Both mean this page is out of date: launched meanwhile, or terms added or moved.
      if (code === "REGISTRATION_ALREADY_LAUNCHED" || code === "REGISTRATION_AFTER_TERM_START") {
        void queryClient.invalidateQueries({ queryKey: eventKeys.detail(eventId) })
      }
    },
  })
}
