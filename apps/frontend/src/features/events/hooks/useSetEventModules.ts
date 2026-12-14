import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import type { EventModules } from "@/lib/event-modules"
import { notify } from "@/lib/notify"
import { eventKeys } from "@/lib/queryKeys"

import { setEventModules, type OrganizerEvent } from "@/features/events/api/events"

export function useSetEventModules(eventId: string, onSaved: (event: OrganizerEvent) => void) {
  const { t } = useTranslation("events")
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (modules: EventModules) => setEventModules(eventId, modules),
    onSuccess: async (updated) => {
      onSaved(updated)
      notify.success(t("modules.saved"))
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: eventKeys.detail(eventId) }),
        queryClient.invalidateQueries({ queryKey: eventKeys.all() }),
      ])
    },
  })
}
