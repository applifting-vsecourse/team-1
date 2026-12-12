import { useEffect, useState } from "react"
import { FileTextIcon, ImageIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog"

import { expenseReceiptUrl, readExpenseReceipt } from "@/features/economics/api/costs"

import { ExpenseReceiptDownload } from "./ExpenseReceiptDownload"
import { ExpenseReceiptImage } from "./ExpenseReceiptImage"

type PreviewState = { kind: "loading" | "error" | "pdf" } | { kind: "image"; url: string }

// Figma (Design system v2): #824 Dialog · Účtenka · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27782-152688 (360 px: 27782-155578)
export function ExpenseReceiptDialog({
  eventId,
  expenseId,
  name,
  fileName,
  contentType,
  className,
}: {
  eventId: string
  expenseId: string
  name: string
  fileName: string
  contentType?: string
  className: string
}) {
  const { t } = useTranslation("economics")
  const [isOpen, setOpen] = useState(false)
  const title = t("receipt.title", { name })
  const ReceiptIcon = contentType === "application/pdf" ? FileTextIcon : ImageIcon

  return (
    <Dialog
      open={isOpen}
      onOpenChange={setOpen}
    >
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className={className}
          aria-label={title}
          title={title}
        >
          <ReceiptIcon aria-hidden />
        </Button>
      </DialogTrigger>
      {isOpen ? (
        <DialogContent
          className="gap-4 sm:max-w-120"
          aria-describedby={undefined}
        >
          <DialogTitle className="pr-10 text-xl/7">{title}</DialogTitle>
          <ReceiptPreview
            eventId={eventId}
            expenseId={expenseId}
            fileName={fileName}
          />
          <p className="text-sm text-muted-foreground">{fileName}</p>
          <ExpenseReceiptDownload
            eventId={eventId}
            expenseId={expenseId}
          />
        </DialogContent>
      ) : null}
    </Dialog>
  )
}

function ReceiptPreview({
  eventId,
  expenseId,
  fileName,
}: {
  eventId: string
  expenseId: string
  fileName: string
}) {
  const { t } = useTranslation("economics")
  const [state, setState] = useState<PreviewState>({ kind: "loading" })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    let url: string | undefined
    readExpenseReceipt(eventId, expenseId, controller.signal).then(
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
  }, [eventId, expenseId, attempt])

  return (
    <div className="grid h-65 max-h-[50dvh] place-items-center rounded-control bg-wash p-4 sm:h-83">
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
            href={expenseReceiptUrl(eventId, expenseId).href}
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
          openUrl={expenseReceiptUrl(eventId, expenseId).href}
          fileName={fileName}
          onError={() => setState({ kind: "error" })}
        />
      ) : null}
    </div>
  )
}
