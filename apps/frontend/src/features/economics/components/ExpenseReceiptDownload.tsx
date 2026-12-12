import { useEffect, useRef, useState } from "react"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { Button } from "@/components/ui/button"
import { DialogClose, DialogFooter } from "@/components/ui/dialog"

import { fetchReceiptDownload } from "@/features/economics/api/costs"

export function ExpenseReceiptDownload({
  eventId,
  expenseId,
}: {
  eventId: string
  expenseId: string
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
      const { blob, fileName } = await fetchReceiptDownload(eventId, expenseId, controller.signal)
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
          className="text-sm text-field-error"
        >
          {t("receiptActions.downloadFailed")}
        </p>
      ) : null}
      <DialogFooter className="sm:*:flex-none">
        <DialogClose asChild>
          <Button
            variant="outline"
            size="lg"
          >
            {t("delete.close")}
          </Button>
        </DialogClose>
        <PendingButton
          type="button"
          variant="outline"
          size="lg"
          isPending={isPending}
          onClick={() => void download()}
        >
          {t("receiptActions.download")}
        </PendingButton>
      </DialogFooter>
    </>
  )
}
