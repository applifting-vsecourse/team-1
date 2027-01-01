import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { apiErrorCode } from "@/lib/api-client"
import { formatDateRange } from "@/lib/date"

import { overviewKeys } from "@/features/event-overview/api/queryKeys"
import {
  confirmSubstitute,
  type Substitute,
  type SubstituteList,
} from "@/features/event-overview/api/substitutes"
import {
  bedKind,
  substituteName,
  type SubstituteTaken,
  type SubstituteTerm,
} from "@/features/event-overview/lib/substitutes"

/** Confirms a substitute on a free bed; a bed taken meanwhile is told by `onTaken`, not as an error. */
export function useConfirmSubstitute({
  eventId,
  term,
  list,
  substitute,
  onConfirmed,
  onTaken,
}: {
  eventId: string
  term: SubstituteTerm
  list: SubstituteList
  substitute: Substitute
  onConfirmed: (applicationId: string) => void
  onTaken: (taken: SubstituteTaken) => void
}) {
  const { t } = useTranslation("eventOverview")
  const client = useQueryClient()
  const kind = bedKind(list, substitute.gender)
  const name = substituteName(substitute)
  const range = formatDateRange(term.startsOn, term.endsOn, { shouldShowYear: true })
  const mutation = useMutation({
    mutationFn: () => confirmSubstitute(eventId, term.id, substitute.applicationId),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: overviewKeys.all() })
      onConfirmed(substitute.applicationId)
    },
    onError: (error) => {
      // Someone took the bed since the list was shown: the list is stale.
      if (apiErrorCode(error) === "BED_ALREADY_TAKEN") {
        void client.invalidateQueries({ queryKey: overviewKeys.all() })
        onTaken({ name, range, beds: t(`substitutes.free${kind}`, { count: 0 }) })
      }
    },
  })
  return {
    kind,
    name,
    range,
    confirm: () => mutation.mutate(),
    isPending: mutation.isPending,
    error: apiErrorCode(mutation.error) === "BED_ALREADY_TAKEN" ? null : mutation.error,
  }
}
