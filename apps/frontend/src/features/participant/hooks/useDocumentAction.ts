import { useState } from "react"
import { useQueryClient } from "@tanstack/react-query"

import { documentKeys } from "@/lib/queryKeys"

/**
 * Runs one action on a document (upload, delete, download): the row shows it pending and keeps
 * the translated error of the last failure until the next try; the list is read again afterwards.
 */
export function useDocumentAction(applicationId: string) {
  const client = useQueryClient()
  const [isPending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const run = async (action: () => Promise<unknown>, onDone?: () => void) => {
    setPending(true)
    setError(null)
    try {
      await action()
      await client.invalidateQueries({
        queryKey: documentKeys.application(applicationId, "participant"),
      })
      onDone?.()
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : String(failure))
    } finally {
      setPending(false)
    }
  }
  return { isPending, error, setError, run }
}
