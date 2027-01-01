import { useState } from "react"
import { useMutation, useQuery } from "@tanstack/react-query"

import { apiErrorCode } from "@/lib/api-client"

import type { ListedApplication } from "@/features/event-overview/api/applications"
import {
  bulkEvaluationPreviewQueryOptions,
  evaluateSelected,
  EVALUATION_PLAN_CHANGED,
  type BulkEvaluationPreview,
  type BulkEvaluationRestChoice,
  type BulkEvaluationResult,
} from "@/features/event-overview/api/bulkEvaluation"

/** The plan for the selected applications and its execution; a plan changed meanwhile is shown again. */
export function useBulkEvaluation({
  eventId,
  termId,
  applications,
  onClose,
  onDone,
}: {
  eventId: string
  termId: string
  applications: ListedApplication[]
  onClose: () => void
  onDone: (result: BulkEvaluationResult) => void
}) {
  const ids = applications.map((application) => application.id)
  const preview = useQuery(bulkEvaluationPreviewQueryOptions(eventId, termId, ids))
  const [isChanged, setIsChanged] = useState(false)
  const [isRestInvalid, setIsRestInvalid] = useState(false)
  const [rest, setRest] = useState<BulkEvaluationRestChoice | undefined>(undefined)
  const data = preview.isError ? undefined : preview.data
  const hasCandidates = (data?.selected.total ?? 0) > 0
  const evaluate = useMutation({
    mutationFn: (shown: BulkEvaluationPreview) =>
      evaluateSelected(
        eventId,
        termId,
        ids,
        {
          confirm: shown.confirm.applications.map(({ applicationId }) => applicationId),
          rest: shown.rest.applications.map(({ applicationId }) => applicationId),
        },
        shown.rest.total > 0 ? rest : undefined,
      ),
    onSuccess: onDone,
    onError: async (error) => {
      if (apiErrorCode(error) !== EVALUATION_PLAN_CHANGED) return
      setIsChanged(true)
      setRest(undefined)
      setIsRestInvalid(false)
      await preview.refetch()
    },
  })
  const isStaleError = apiErrorCode(evaluate.error) === EVALUATION_PLAN_CHANGED

  const changeRest = (option: BulkEvaluationRestChoice) => {
    setRest(option)
    setIsRestInvalid(false)
  }
  const submit = () => {
    if (!data) return
    if (data.rest.total > 0 && !rest) {
      setIsRestInvalid(true)
      return
    }
    if (rest === "KEEP" && data.confirm.total === 0) {
      onClose()
      return
    }
    evaluate.mutate(data)
  }

  return {
    preview,
    data,
    hasCandidates,
    rest,
    changeRest,
    isRestInvalid,
    isChanged,
    evaluate,
    isStaleError,
    submit,
  }
}
