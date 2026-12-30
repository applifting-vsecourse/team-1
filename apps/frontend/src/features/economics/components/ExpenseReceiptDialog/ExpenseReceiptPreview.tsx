import { useEffect, useState } from "react"
import { FileTextIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

import { expenseReceiptUrl, readExpenseReceipt } from "@/features/economics/api/costs"

import { ExpenseReceiptImage } from "./ExpenseReceiptImage"

type PreviewState = { kind: "loading" | "error" | "pdf" } | { kind: "image"; url: string }

export function ExpenseReceiptPreview({
  eventId,
  expenseId,
  receiptId,
  fileName,
}: {
  eventId: string
  expenseId: string
  receiptId: string
  fileName: string
}) {
  const { t } = useTranslation("economics")
  const [state, setState] = useState<PreviewState>({ kind: "loading" })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    let url: string | undefined
    readExpenseReceipt(eventId, expenseId, receiptId, controller.signal).then(
      (blob) => {
        if (controller.signal.aborted) return
        if (blob.type === "application/pdf") {
          setState({ kind: "pdf" })
        } else {
          url = URL.createObjectURL(blob)
          setState({ kind: "image", url })
        }
      },
      () => {
        if (!controller.signal.aborted) setState({ kind: "error" })
      },
    )
    return () => {
      controller.abort()
      if (url) URL.revokeObjectURL(url)
    }
  }, [eventId, expenseId, receiptId, attempt])

  return (
    <div className="grid h-65.5 max-h-[50dvh] grid-rows-[minmax(0,1fr)] place-items-center overflow-hidden rounded-lg bg-wash p-4 sm:h-83">
      {state.kind === "loading" ? <p role="status">{t("loading")}</p> : null}
      {state.kind === "error" ? (
        <div className="flex flex-col items-center gap-2 text-center">
          <p
            role="alert"
            className="text-field-error"
          >
            {t("receipt.loadFailed")}
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setState({ kind: "loading" })
              setAttempt(attempt + 1)
            }}
          >
            {t("receipt.retry")}
          </Button>
        </div>
      ) : null}
      {state.kind === "pdf" ? (
        <Button
          asChild
          variant="outline"
        >
          <a
            href={expenseReceiptUrl(eventId, expenseId, receiptId).href}
            target="_blank"
            rel="noopener noreferrer"
          >
            <FileTextIcon aria-hidden />
            {t("receipt.openPdf")}
          </a>
        </Button>
      ) : null}
      {state.kind === "image" ? (
        <ExpenseReceiptImage
          previewUrl={state.url}
          openUrl={expenseReceiptUrl(eventId, expenseId, receiptId).href}
          fileName={fileName}
          onError={() => setState({ kind: "error" })}
        />
      ) : null}
    </div>
  )
}
