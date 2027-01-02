import { useEffect, useEffectEvent, useState } from "react"
import { useIsFetching, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { apiErrorCode } from "@/lib/api-client"
import { notify } from "@/lib/notify"
import { applicationKeys, participantKeys } from "@/lib/queryKeys"

import { overviewKeys } from "@/features/event-overview/api/queryKeys"
import {
  changeTerms,
  termChangeOptionsQueryOptions,
  termChangePreviewQueryOptions,
} from "@/features/event-overview/api/termChange"
import type { TermStatusDetail } from "@/features/event-overview/api/termStatus"
import {
  nextTermIds,
  termChangeAction,
  termChangeCandidates,
} from "@/features/event-overview/components/OrganizerTermChange/lib/term-change"

export type TermChange = ReturnType<typeof useTermChange>

/** The choice of the new term, its preview, the consent to exceed the capacity and the change. */
export function useTermChange({
  applicationId,
  term,
  existingTermIds,
  isSourceGone,
  onClose,
  onSaved,
}: {
  applicationId: string
  term: TermStatusDetail | null
  existingTermIds: string[]
  isSourceGone?: boolean
  onClose?: () => boolean
  onSaved?: () => void
}) {
  const { t } = useTranslation("eventOverview")
  const client = useQueryClient()
  const options = useQuery(termChangeOptionsQueryOptions(applicationId))
  const fetchingTerms = useIsFetching({ queryKey: overviewKeys.termStatuses(applicationId) })
  const action = termChangeAction(term)
  const isAddOnly = action !== "swap"
  const [dialog, setDialog] = useState<"open" | "closed" | "lost">("open")
  const isOpen = dialog === "open"
  const [nextId, setNextId] = useState("")
  const [isOverCapacityConfirmed, setIsOverCapacityConfirmed] = useState(false)
  const [shouldShowCapacityError, setShowCapacityError] = useState(false)

  const candidates = isSourceGone
    ? []
    : termChangeCandidates(options.data ?? [], term, existingTermIds)
  const next = candidates.find((row) => row.id === (action === "restore" ? term?.termId : nextId))
  const termIds = nextTermIds(options.data ?? [], term, next?.id)
  const preview = useQuery({
    ...termChangePreviewQueryOptions(applicationId, termIds, isAddOnly),
    enabled: isOpen && termIds.length > 0,
  })
  const added = preview.data?.added.find((row) => row.termId === next?.id)
  const shouldConfirmCapacity = added?.fits === false
  const isMissingCapacityConfirmation =
    shouldConfirmCapacity && shouldShowCapacityError && !isOverCapacityConfirmed

  const close = () => {
    setDialog("closed")
    return onClose?.() ?? true
  }
  const mutation = useMutation({
    mutationFn: () => changeTerms(applicationId, termIds, isOverCapacityConfirmed, isAddOnly),
    onSuccess: async () => {
      if (close()) {
        notify.success(t(isAddOnly ? `termChange.${action}.done` : "termChange.done.title"))
      }
      await Promise.all([
        client.invalidateQueries({ queryKey: overviewKeys.all() }),
        client.invalidateQueries({ queryKey: participantKeys.applications() }),
        client.invalidateQueries({
          queryKey: applicationKeys.transport(applicationId, "organizer"),
        }),
      ])
      onSaved?.()
    },
    onError: async (error) => {
      if (apiErrorCode(error) !== "CAPACITY_EXCEEDED") return
      setIsOverCapacityConfirmed(false)
      await preview.refetch()
    },
  })

  const selectTerm = (id: string) => {
    setNextId(id)
    setIsOverCapacityConfirmed(false)
    setShowCapacityError(false)
    mutation.reset()
  }
  const confirmCapacity = (isChecked: boolean) => {
    setIsOverCapacityConfirmed(isChecked)
    setShowCapacityError(false)
  }
  const submit = () => {
    if (shouldConfirmCapacity && !isOverCapacityConfirmed) {
      setShowCapacityError(true)
    } else {
      mutation.mutate()
    }
  }

  // Wait for both reloads so focus lands on the menu that survives the change.
  const isOfferGone =
    isOpen &&
    options.data !== undefined &&
    candidates.length === 0 &&
    !mutation.isPending &&
    !options.isFetching &&
    fetchingTerms === 0
  if (isOfferGone) setDialog("lost")
  const reportLostOffer = useEffectEvent(() => {
    onClose?.()
    onSaved?.()
  })
  useEffect(() => {
    if (dialog === "lost") reportLostOffer()
  }, [dialog])

  return {
    action,
    candidates,
    isOpen,
    close,
    nextId,
    selectTerm,
    preview,
    added,
    shouldConfirmCapacity,
    isOverCapacityConfirmed,
    isMissingCapacityConfirmation,
    confirmCapacity,
    submit,
    isPending: mutation.isPending,
    /** A full term is not an error to show: the capacity asks for the consent again. */
    errorMessage:
      mutation.error && apiErrorCode(mutation.error) !== "CAPACITY_EXCEEDED"
        ? mutation.error.message
        : null,
  }
}
