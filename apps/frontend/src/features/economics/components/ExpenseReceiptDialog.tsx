import { useEffect, useState } from "react"
import { FileTextIcon, ImageIcon } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"

import { expenseReceiptUrl, readExpenseReceipt } from "@/features/economics/api/costs"

import { ExpenseReceiptImage } from "./ExpenseReceiptImage"

type PreviewState = { kind: "loading" } | { kind: "error" } | { kind: "pdf" | "image"; url: string }

// Figma (Design system v2): #824 Dialog · Účtenka · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27782-152688 (360 px: 27782-155578)
export function ExpenseReceiptDialog({
  eventId,
  expenseId,
  name,
  fileName,
  className,
}: {
  eventId: string
  expenseId: string
  name: string
  fileName: string
  className: string
}) {
  const { t } = useTranslation("economics")
  const [isOpen, setOpen] = useState(false)
  const title = t("receipt.title", { name })
  const downloadUrl = expenseReceiptUrl(eventId, expenseId)
  downloadUrl.searchParams.set("download", "1")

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
          <ImageIcon aria-hidden />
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
          <DialogFooter className="sm:*:flex-none">
            <DialogClose asChild>
              <Button
                variant="outline"
                size="lg"
              >
                {t("delete.close")}
              </Button>
            </DialogClose>
            <Button
              asChild
              variant="outline"
              size="lg"
            >
              <a href={downloadUrl.href}>{t("receiptActions.download")}</a>
            </Button>
          </DialogFooter>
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
        url = URL.createObjectURL(blob)
        setState({ kind: blob.type === "application/pdf" ? "pdf" : "image", url })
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
            href={state.url}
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
