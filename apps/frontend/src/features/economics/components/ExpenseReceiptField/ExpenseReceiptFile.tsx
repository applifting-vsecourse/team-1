import { useRef } from "react"
import { FileTextIcon, Trash2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import receiptImage from "@/assets/economics/receipt-image.svg"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"

export function ExpenseReceiptFile({
  fileName,
  contentType,
  onRemove,
  onRemoveFocus,
  isDisabled,
  isStored = false,
}: {
  fileName: string
  contentType: string
  onRemove: () => void
  onRemoveFocus: () => void
  isDisabled: boolean
  isStored?: boolean
}) {
  const { t } = useTranslation("economics")
  const confirmed = useRef(false)

  const removeFile = () => {
    confirmed.current = isStored
    onRemove()
    if (!isStored) onRemoveFocus()
  }

  const remove = (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      className="relative shrink-0 text-muted-foreground hover:bg-card active:bg-card max-lg:size-8 max-lg:after:absolute max-lg:after:-inset-1.5"
      aria-label={t("receipt.removeFile", { fileName })}
      onClick={isStored ? undefined : removeFile}
      disabled={isDisabled}
    >
      <Trash2 aria-hidden />
    </Button>
  )

  return (
    <li className="flex items-center gap-3 rounded-control bg-wash p-3">
      <span className="grid size-14 shrink-0 place-items-center rounded-md bg-card">
        {contentType === "application/pdf" ? (
          <FileTextIcon
            className="size-7 text-muted-foreground"
            aria-hidden
          />
        ) : (
          <img
            src={receiptImage}
            alt=""
            width={28}
            height={28}
          />
        )}
      </span>
      <p className="min-w-0 flex-1 text-sm wrap-anywhere">{fileName}</p>
      {isStored ? (
        <Dialog>
          <DialogTrigger asChild>{remove}</DialogTrigger>
          <DialogContent
            className="gap-4 sm:max-w-120"
            onCloseAutoFocus={(event) => {
              if (!confirmed.current) return
              event.preventDefault()
              onRemoveFocus()
            }}
          >
            <DialogTitle className="text-xl/7">{t("receipt.removeTitle")}</DialogTitle>
            <DialogDescription className="wrap-anywhere">
              {t("receipt.removeDescription", { fileName })}
            </DialogDescription>
            <DialogFooter>
              <DialogClose asChild>
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                >
                  {t("dialog.cancel")}
                </Button>
              </DialogClose>
              <Button
                type="button"
                variant="destructive"
                size="lg"
                onClick={removeFile}
                disabled={isDisabled}
              >
                {t("receipt.remove")}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      ) : (
        remove
      )}
    </li>
  )
}
