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
      if (apiErrorCode(error) === "REGISTRATION_ALREADY_LAUNCHED") {
        void queryClient.invalidateQueries({ queryKey: eventKeys.detail(eventId) })
      }
    },
  })
}
