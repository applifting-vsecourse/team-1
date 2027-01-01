import { useMutation, useQueryClient } from "@tanstack/react-query"
import { HTTPError, NetworkError, TimeoutError } from "ky"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { translatedErrorMessage } from "@/lib/api-client"

import { overviewKeys } from "@/features/event-overview/api/queryKeys"

/** A timeout, lost response or server error can follow a committed write. */
export function hasUncertainOutcome(error: unknown): boolean {
  return (
    error instanceof NetworkError ||
    error instanceof TimeoutError ||
    (error instanceof HTTPError && (error.response.status >= 500 || error.response.status === 408))
  )
}

export function RefreshAfterWrite({
  label,
  onRefreshed,
  onError,
}: {
  label: string
  onRefreshed: () => void
  /** Takes over the message of a failed refresh, for a dialog that already shows an alert. */
  onError?: (message: string) => void
}) {
  const { t } = useTranslation(["common", "errors"])
  const client = useQueryClient()
  const messageOf = (error: Error) =>
    translatedErrorMessage(error) ??
    (error instanceof NetworkError || error instanceof TimeoutError
      ? t("common:state.offline")
      : t("errors:UNKNOWN"))
  const refresh = useMutation({
    mutationFn: () =>
      client.invalidateQueries(
        {
          queryKey: overviewKeys.all(),
          // A preview may rightly refuse after the write; that must not fail the refresh.
          predicate: (query) =>
            query.queryKey[1] !== overviewKeys.correctionPreviewSegment &&
            query.queryKey[1] !== overviewKeys.refundPreviewSegment,
        },
        { throwOnError: true },
      ),
    onError: (error) => onError?.(messageOf(error)),
  })
  return (
    <div className="flex flex-col gap-2">
      {refresh.isError && !onError && (
        <p
          role="alert"
          className="text-sm text-destructive"
        >
          {messageOf(refresh.error)}
        </p>
      )}
      <PendingButton
        type="button"
        size="lg"
        isPending={refresh.isPending}
        // Given to `mutate`, so it is dropped once this dialog is gone: a slow refresh must not
        // close the one opened after it.
        onClick={() => refresh.mutate(undefined, { onSuccess: onRefreshed })}
      >
        {label}
      </PendingButton>
    </div>
  )
}
