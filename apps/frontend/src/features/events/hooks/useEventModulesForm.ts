import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { ALL_MODULES_ON, EVENT_MODULE_LIST, modulesEqual } from "@/lib/event-modules"
import { notify } from "@/lib/notify"
import { eventKeys } from "@/lib/queryKeys"

import { eventFeePreviewQueryOptions } from "@/features/events/api/event-fee"
import { setEventModules, type OrganizerEvent } from "@/features/events/api/events"

export function useEventModulesForm(event: OrganizerEvent) {
  const { t } = useTranslation("events")
  const queryClient = useQueryClient()
  const [draft, setDraft] = useState(event.modules)
  const [isConfirming, setIsConfirming] = useState(false)
  const newModules = EVENT_MODULE_LIST.filter((module) => draft[module] && !event.modules[module])
  const isBilled = event.billingStatus === "BILLED" || event.billingStatus === "PAID"
  const isFrozen = isBilled || (event.modulesLocked && modulesEqual(event.modules, ALL_MODULES_ON))
  const isChanged = !modulesEqual(draft, event.modules)
  const preview = useQuery({
    ...eventFeePreviewQueryOptions(event.id, draft),
    enabled: !isFrozen && isConfirming && newModules.length > 0,
  })
  const save = useMutation({
    mutationFn: () => setEventModules(event.id, draft),
    onSuccess: async (updated) => {
      setIsConfirming(false)
      setDraft(updated.modules)
      notify.success(t("modules.saved"))
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: eventKeys.detail(event.id) }),
        queryClient.invalidateQueries({ queryKey: eventKeys.all() }),
      ])
    },
  })

  function submit() {
    if (isFrozen || !isChanged || isConfirming || save.isPending) return
    if (event.modulesLocked && newModules.length > 0) {
      save.reset()
      setIsConfirming(true)
    } else {
      save.mutate()
    }
  }

  return {
    draft: isFrozen ? event.modules : draft,
    isBilled,
    setDraft,
    isChanged,
    isFrozen,
    isFreeLocked: isFrozen && event.isFree,
    isConfirming: !isFrozen && isConfirming,
    newModules,
    preview,
    save,
    submit,
    discard: () => {
      setDraft(event.modules)
      save.reset()
    },
    cancelConfirmation: () => {
      save.reset()
      setIsConfirming(false)
    },
  }
}
