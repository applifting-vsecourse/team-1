import { useState, type RefObject } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import {
  ALL_MODULES_ON,
  EVENT_MODULE_LIST,
  modulesEqual,
  type EventModule,
} from "@/lib/event-modules"
import { notify } from "@/lib/notify"
import { eventKeys } from "@/lib/queryKeys"

import { eventFeePreviewQueryOptions } from "@/features/events/api/event-fee"
import { setEventModules, type OrganizerEvent } from "@/features/events/api/events"

export function useEventModulesForm(
  event: OrganizerEvent,
  enable?: EventModule,
  trigger?: RefObject<HTMLButtonElement | null>,
) {
  const { t } = useTranslation("events")
  const queryClient = useQueryClient()
  const [draft, setDraft] = useState(enable ? { ...event.modules, [enable]: true } : event.modules)
  const [isConfirming, setIsConfirming] = useState(false)
  const selected = enable ? { ...event.modules, [enable]: true } : draft
  const newModules = EVENT_MODULE_LIST.filter(
    (module) => selected[module] && !event.modules[module],
  )
  const isBilled = event.billingStatus === "BILLED" || event.billingStatus === "PAID"
  const isFrozen = isBilled || (event.modulesLocked && modulesEqual(event.modules, ALL_MODULES_ON))
  const isChanged = !modulesEqual(selected, event.modules)
  const preview = useQuery({
    ...eventFeePreviewQueryOptions(event.id, selected),
    enabled: !isFrozen && isConfirming && newModules.length > 0,
  })
  const save = useMutation({
    mutationFn: () => setEventModules(event.id, selected),
    // The enabled link replaces the menu button, but its list item survives the refresh.
    onMutate: () => trigger?.current?.closest("li"),
    onError: () => {
      // Closing the mobile sheet unmounts the inline error before the request settles.
      if (trigger && !trigger.current) notify.error(t("modules.saveFailed"))
    },
    onSuccess: async (updated, _variables, item) => {
      setIsConfirming(false)
      setDraft(updated.modules)
      notify.success(t("modules.saved"))
      queryClient.setQueryData(eventKeys.detail(event.id), updated)
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: eventKeys.detail(event.id) }),
        queryClient.invalidateQueries({ queryKey: eventKeys.all() }),
      ])
      item?.querySelector("a")?.focus()
    },
  })

  function submit() {
    if (isFrozen || !isChanged || isConfirming || save.isPending) return
    if (newModules.length > 0) {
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
