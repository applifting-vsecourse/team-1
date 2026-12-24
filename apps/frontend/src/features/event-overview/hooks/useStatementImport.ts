import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { notify } from "@/lib/notify"

import {
  uploadBankStatement,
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
  return { statement, upload, error, select, cancel }
}
