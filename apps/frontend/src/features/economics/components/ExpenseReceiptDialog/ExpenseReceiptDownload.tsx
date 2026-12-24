import { useEffect, useRef, useState } from "react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"

import { fetchReceiptDownload } from "@/features/economics/api/costs"

export function ExpenseReceiptDownload({
  eventId,
  expenseId,
  receiptId,
}: {
  eventId: string
  expenseId: string
  receiptId: string
}) {
  const { t } = useTranslation("economics")
  const request = useRef<AbortController>(null)
  const [isPending, setPending] = useState(false)
  const [isFailed, setFailed] = useState(false)
  useEffect(() => () => request.current?.abort(), [])

  const download = async () => {
    if (request.current) return
    const controller = new AbortController()
    request.current = controller
    setPending(true)
    setFailed(false)
    try {
      const { blob, fileName } = await fetchReceiptDownload(
        eventId,
        expenseId,
        receiptId,
        controller.signal,
      )
      if (controller.signal.aborted) return
      const url = URL.createObjectURL(blob)
      const link = document.createElement("a")
      link.href = url
      link.download = fileName
      document.body.append(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch {
      if (!controller.signal.aborted) setFailed(true)
    } finally {
      request.current = null
      if (!controller.signal.aborted) setPending(false)
    }
  }

  return (
    <>
      {isFailed ? (
        <p
          role="alert"
          className="order-last w-full text-sm text-field-error"
        >
          {t("receiptActions.downloadFailed")}
        </p>
      ) : null}
      <PendingButton
        type="button"
        variant="ghost"
        size="sm"
        isPending={isPending}
        onClick={() => void download()}
      >
        {t("receiptActions.download")}
      </PendingButton>
    </>
  )
}
