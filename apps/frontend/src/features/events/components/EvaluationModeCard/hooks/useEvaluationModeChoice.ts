import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { notify } from "@/lib/notify"
import { eventKeys } from "@/lib/queryKeys"

import { setEvaluationMode, type EvaluationMode } from "@/features/events/api/events"

/** The chosen, not yet saved evaluation mode and its saving. */
export function useEvaluationModeChoice(eventId: string, saved: EvaluationMode | null) {
  const { t } = useTranslation("events")
  const queryClient = useQueryClient()
  const [mode, setMode] = useState<EvaluationMode | null>(saved)
  const mutation = useMutation({
    mutationFn: (chosen: EvaluationMode) => setEvaluationMode(eventId, chosen),
    onSuccess: async (updated) => {
      setMode(updated.evaluationMode)
      notify.success(t("evaluationMode.saved"))
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: eventKeys.detail(eventId) }),
        queryClient.invalidateQueries({ queryKey: eventKeys.all() }),
      ])
    },
  })

  const discard = () => {
    setMode(saved)
    mutation.reset()
  }

  return { mode, setMode, mutation, discard }
}
