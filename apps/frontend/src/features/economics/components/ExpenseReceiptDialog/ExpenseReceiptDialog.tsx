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

import { ExpenseReceiptViewer } from "./ExpenseReceiptViewer"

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
  const [receipt] = receipts
  const title = t(receipts.length === 1 ? "receipt.title" : "receiptViewer.title", { name })
  const ReceiptIcon =
    receipts.length === 1 && receipt?.contentType === "application/pdf" ? FileTextIcon : ImageIcon

  if (!receipt) return null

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
          <ExpenseReceiptViewer
            eventId={eventId}
            expenseId={expenseId}
            receipts={receipts}
          />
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
