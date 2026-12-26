import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { notify } from "@/lib/notify"

import {
  markEventBilled,
  markEventPaid,
  organizationKeys,
  type OrganizationEvent,
} from "@/features/admin-organizations/api/adminOrganizations"

const STEPS = { billed: markEventBilled, paid: markEventPaid } as const

/** One step forward of an event's settlement; the lists are refreshed either way. */
export function useEventBillingStep(step: keyof typeof STEPS, onDone?: () => void) {
  const { t } = useTranslation("adminOrganizations")
  const client = useQueryClient()
  const refresh = () => client.invalidateQueries({ queryKey: organizationKeys.all() })
  return useMutation({
    mutationFn: (event: OrganizationEvent) => STEPS[step](event),
    onSuccess: async () => {
      await refresh()
      notify.success(t(step === "billed" ? "billing.toastBilled" : "billing.toastPaid"))
      onDone?.()
    },
    onError: async (failure) => {
      notify.error(failure.message)
      await refresh()
      onDone?.()
    },
  })
}
