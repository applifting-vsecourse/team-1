import { useState } from "react"

import { apiErrorCode, apiErrorParams } from "@/lib/api-client"

import type { ExpenseReceipt } from "@/features/economics/api/costs"

export const photoTypes = ["image/jpeg", "image/png"]
export const receiptTypes = [...photoTypes, "application/pdf"]
export const maxNewReceipts = 10

const maxReceiptSize = 5 * 1024 * 1024

type PendingReceipt = { id: string; file: File }

export type ReceiptFileError = {
  code: "tooLarge" | "invalidType"
  fileName: string
}

export function receiptErrorFromApi(error: unknown): ReceiptFileError | undefined {
  const code = apiErrorCode(error)
  const fileName = apiErrorParams(error)?.fileName
  if (!fileName) return
  if (code === "COST_RECEIPT_TOO_LARGE") return { code: "tooLarge", fileName }
  if (code === "COST_RECEIPT_INVALID_TYPE") return { code: "invalidType", fileName }
}

export function useExpenseReceiptDraft(stored: ExpenseReceipt[] = []) {
  const [pending, setPending] = useState<PendingReceipt[]>([])
  const [discarded, setDiscarded] = useState<string[]>([])
  const [removed, setRemoved] = useState<string[]>([])
  const [errors, setErrors] = useState<ReceiptFileError[]>([])
  const [hasExceededLimit, setHasExceededLimit] = useState(false)

  const add = (files: File[]) => {
    const next = [...pending]
    const nextErrors: ReceiptFileError[] = []
    let didExceedLimit = false

    for (const file of files) {
      if (file.size > maxReceiptSize) {
        nextErrors.push({ code: "tooLarge", fileName: file.name })
      } else if (!file.size || !receiptTypes.includes(file.type)) {
        nextErrors.push({ code: "invalidType", fileName: file.name })
      } else if (next.length >= maxNewReceipts) {
        didExceedLimit = true
      } else {
        next.push({ id: crypto.randomUUID(), file })
      }
    }

    setPending(next)
    setErrors(nextErrors)
    setHasExceededLimit(didExceedLimit)
  }

  const clearFeedback = () => {
    setErrors([])
    setHasExceededLimit(false)
  }

  const removePending = (id: string) => {
    // A previous PUT may have committed even if its response never arrived.
    setDiscarded((current) => [...current, id])
    setPending((current) => current.filter((entry) => entry.id !== id))
    setHasExceededLimit(false)
  }

  return {
    add,
    errors,
    hasExceededLimit,
    clearFeedback,
    removePending,
    removeStored: (id: string) => setRemoved((current) => [...current, id]),
    visibleStored: stored.filter(({ id }) => !removed.includes(id)),
    pending,
    input: {
      ...(pending.length && {
        receipts: pending.map(({ file }) => file),
        receiptKeys: pending.map(({ id }) => id),
      }),
      ...(discarded.length && { removeReceiptKeys: discarded }),
      ...(removed.length && { removeReceiptIds: removed }),
    },
  }
}
