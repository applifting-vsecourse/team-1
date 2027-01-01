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
import { termChangeCandidates } from "@/features/event-overview/lib/term-change-candidates"

/** The state of the dialog that swaps, adds or restores a term, with its preview and write. */
export function useOrganizerTermChange({
  applicationId,
  term,
  existingTermIds,
  isSourceGone = false,
  onClose,
  onSaved,
}: {
  applicationId: string
  term: TermStatusDetail | null
  existingTermIds: string[]
  isSourceGone?: boolean
  onClose?: () => void
  onSaved?: () => void
}) {
  const { t } = useTranslation("eventOverview")
  const client = useQueryClient()
  const options = useQuery(termChangeOptionsQueryOptions(applicationId))
  const fetchingTerms = useIsFetching({ queryKey: overviewKeys.termStatuses(applicationId) })
  const isRestore = term?.status === "CANCELLED"
  const isAddOnly = !term || isRestore
  const action: "restore" | "add" = isRestore ? "restore" : "add"
  const [isOpen, setIsOpen] = useState(term !== null)
  const [nextId, setNextId] = useState("")
  const [isOverCapacityConfirmed, setIsOverCapacityConfirmed] = useState(false)
  const [shouldShowCapacityError, setShowCapacityError] = useState(false)

  const current = options.data?.filter((row) => row.selected) ?? []
  const candidates = isSourceGone ? [] : termChangeCandidates(options.data, term, existingTermIds)
  const next = candidates.find((row) => row.id === (isRestore ? term.termId : nextId))
  const keptIds = isAddOnly
    ? []
    : current.filter((row) => row.id !== term?.termId).map((row) => row.id)
  const termIds = next ? [...keptIds, next.id] : []
  const preview = useQuery({
    ...termChangePreviewQueryOptions(applicationId, termIds, isAddOnly),
    enabled: isOpen && termIds.length > 0,
  })
  const added = preview.data?.added.find((row) => row.termId === next?.id)
  const shouldConfirmCapacity = added?.fits === false
  const isMissingCapacityConfirmation =
    shouldConfirmCapacity && shouldShowCapacityError && !isOverCapacityConfirmed

  const reset = () => {
    setIsOpen(false)
    setIsOverCapacityConfirmed(false)
    setShowCapacityError(false)
  }
  const close = () => {
    reset()
    onClose?.()
  }
  const mutation = useMutation({
    mutationFn: () => changeTerms(applicationId, termIds, isOverCapacityConfirmed, isAddOnly),
    onSuccess: async () => {
      close()
      setNextId("")
      if (isAddOnly) {
        notify.success(t(`termChange.${action}.done`))
      } else {
        notify.success(t("termChange.done.title"))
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

  // Another action took the last term on offer, or the term being swapped or restored: end this one,
  // or its dialog would offer what cannot happen, or reopen on its own once a term is on offer.
  // Only once both reloads are in: the focus has to land on what is left of the rows.
  const isReloading = options.isFetching || fetchingTerms > 0
  const isOfferGone =
    isOpen &&
    options.data !== undefined &&
    candidates.length === 0 &&
    !mutation.isPending &&
    !isReloading
  const [hasLostOffer, setHasLostOffer] = useState(false)
  if (isOfferGone) {
    reset()
    setHasLostOffer(true)
  }
  const reportLostOffer = useEffectEvent(() => {
    onClose?.()
    onSaved?.()
  })
  useEffect(() => {
    if (hasLostOffer) reportLostOffer()
  }, [hasLostOffer])

  const open = () => {
    mutation.reset()
    setNextId("")
    setHasLostOffer(false)
    setIsOpen(true)
  }

  return {
    isRestore,
    isAddOnly,
    action,
    isOpen,
    open,
    close,
    nextId,
    candidates,
    preview,
    added,
    shouldConfirmCapacity,
    isMissingCapacityConfirmation,
    isOverCapacityConfirmed,
    mutation,
    selectTerm,
    confirmCapacity,
    submit,
  }
}
