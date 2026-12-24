import { useState } from "react"
import { FileTextIcon, ImageIcon, XIcon } from "lucide-react"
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

import type { ExpenseReceipt } from "@/features/economics/api/costs"

import { ExpenseReceiptDownload } from "./ExpenseReceiptDownload"
import { ExpenseReceiptPreview } from "./ExpenseReceiptPreview"

// Figma (Design system v2): Dialog · Účtenky · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28017-33566 (360 px: 28017-33813)
export function ExpenseReceiptDialog({
  eventId,
  expenseId,
  name,
  receipts,
  className,
}: {
  eventId: string
  expenseId: string
  name: string
  receipts: ExpenseReceipt[]
  className: string
}) {
  const { t } = useTranslation(["economics", "common"])
  const [isOpen, setOpen] = useState(false)
  const [selectedId, setSelectedId] = useState<string>()
  const currentIndex = Math.max(
    0,
    receipts.findIndex(({ id }) => id === selectedId),
  )
  const receipt = receipts[currentIndex]
  const title = t(receipts.length === 1 ? "receipt.title" : "receiptViewer.title", { name })
  const ReceiptIcon =
    receipts.length === 1 && receipt?.contentType === "application/pdf" ? FileTextIcon : ImageIcon

  if (!receipt) return null

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(isNextOpen) => {
        setOpen(isNextOpen)
        if (!isNextOpen) setSelectedId(undefined)
      }}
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
          showCloseButton={false}
          aria-describedby={undefined}
        >
          <div className="flex items-center justify-between gap-3">
            <DialogTitle className="text-xl/7">{title}</DialogTitle>
            <DialogClose asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-9"
                aria-label={t("common:close")}
              >
                <XIcon aria-hidden />
              </Button>
            </DialogClose>
          </div>
          <ExpenseReceiptPreview
            key={receipt.id}
            eventId={eventId}
            expenseId={expenseId}
            receiptId={receipt.id}
            fileName={receipt.fileName}
          />
          <div className="flex flex-wrap items-center justify-between gap-x-2">
            <p className="min-w-0 text-xs/4.5 font-medium wrap-anywhere text-muted-foreground">
              {receipt.fileName}
            </p>
            <ExpenseReceiptDownload
              key={receipt.id}
              eventId={eventId}
              expenseId={expenseId}
              receiptId={receipt.id}
            />
          </div>
          {receipts.length > 1 ? (
            <div className="flex items-center justify-between">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-9 font-semibold"
                disabled={currentIndex === 0}
                onClick={() => setSelectedId(receipts[currentIndex - 1]?.id)}
              >
                {t("receiptViewer.previous")}
              </Button>
              <p
                role="status"
                className="text-xs/4.5 font-medium text-muted-foreground"
              >
                {t("receiptViewer.position", { current: currentIndex + 1, total: receipts.length })}
              </p>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-9 font-semibold"
                disabled={currentIndex === receipts.length - 1}
                onClick={() => setSelectedId(receipts[currentIndex + 1]?.id)}
              >
                {t("receiptViewer.next")}
              </Button>
            </div>
          ) : null}
          <DialogFooter className="sm:*:flex-none">
            <DialogClose asChild>
              <Button
                variant="outline"
                size="xl"
                className="min-h-12 px-5"
              >
                {t("delete.close")}
              </Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      ) : null}
    </Dialog>
  )
}
