import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { notify } from "@/lib/notify"

import {
  uploadBankStatement,
  type OnAssigned,
  type StatementColumns,
  type StatementImportResult,
  type StatementPreview,
} from "@/features/event-overview/api/bankStatements"
import { overviewKeys } from "@/features/event-overview/api/queryKeys"

const MAX_STATEMENT_BYTES = 2 * 1024 * 1024

export function useStatementImport(eventId: string) {
  const { t } = useTranslation("eventOverview")
  const queryClient = useQueryClient()
  const [statement, setStatement] = useState<{
    data: StatementPreview | StatementImportResult
    file: File
  } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const upload = useMutation({
    mutationFn: ({ file, columns }: { file: File; columns?: StatementColumns }) =>
      uploadBankStatement(eventId, file, columns),
    onMutate: () => setError(null),
    onSuccess: async (data, { file }) => {
      setStatement({ data, file })
      if ("needsMapping" in data) return
      notify.success(t("bankStatement.done"))
      await queryClient.invalidateQueries({ queryKey: overviewKeys.unmatchedTransactions(eventId) })
      await queryClient.invalidateQueries({ queryKey: overviewKeys.payments() })
    },
    onError: (error) => setError(error.message),
  })
  function select(file: File) {
    setStatement(null)
    if (file.size > MAX_STATEMENT_BYTES) {
      setError(t("bankStatement.upload.tooLarge"))
      return
    }
    upload.mutate({ file })
  }
  function cancel() {
    setStatement(null)
    setError(null)
    upload.reset()
  }
  const onAssigned: OnAssigned = ({ id, amountCents }, owedCzk) => {
    setStatement((current) => {
      // Ignore a late success after another upload, even if it retried the same row.
      if (!current || current.file !== statement?.file || "needsMapping" in current.data) {
        return current
      }
      const result = current.data
      if (
        !result.unmatchedTransactions.some(
          (row) => row.id === id && row.amountCents === amountCents,
        )
      ) {
        return current
      }
      const amountCzk = amountCents / 100
      const excess = Math.max(0, amountCzk - Math.max(0, owedCzk))
      return {
        ...current,
        data: {
          ...result,
          unmatchedTransactions: result.unmatchedTransactions.filter((row) => row.id !== id),
          unmatchedCount: result.unmatchedCount - 1,
          unmatchedCzk: (Math.round(result.unmatchedCzk * 100) - amountCents) / 100,
          matchedCount: result.matchedCount + 1,
          matchedCzk: result.matchedCzk + amountCzk,
          overpaidCount: result.overpaidCount + (excess > 0 ? 1 : 0),
          overpaidCzk: result.overpaidCzk + excess,
        },
      }
    })
  }
  return { statement, upload, error, select, cancel, onAssigned }
}
