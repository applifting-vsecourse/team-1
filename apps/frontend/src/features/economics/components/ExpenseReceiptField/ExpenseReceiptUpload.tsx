import { useRef, type Ref } from "react"
import { useTranslation } from "react-i18next"

import receiptUpload from "@/assets/economics/receipt-upload.svg"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

import { ExpenseReceiptInput } from "./ExpenseReceiptInput"

export function ExpenseReceiptUpload({
  pickerButton,
  id,
  helpId,
  hasErrors,
  isDisabled,
  hasReceipts,
  onSelect,
}: {
  pickerButton: Ref<HTMLButtonElement>
  id: string
  helpId: string
  hasErrors: boolean
  isDisabled: boolean
  hasReceipts: boolean
  onSelect: (files: File[]) => void
}) {
  const { t } = useTranslation("economics")
  const picker = useRef<HTMLInputElement>(null)
  const camera = useRef<HTMLInputElement>(null)
  const canDrop = !isDisabled && !hasReceipts
  const input = { hasErrors, helpId, isDisabled, onSelect }
  return (
    <>
      <ExpenseReceiptInput
        ref={picker}
        {...input}
      />
      <ExpenseReceiptInput
        isCamera
        ref={camera}
        {...input}
      />
      <div
        role="group"
        aria-label={t("receipt.upload")}
        className={cn(
          "flex flex-col items-center gap-2 rounded-lg border border-dashed bg-wash p-4",
          hasErrors ? "border-field-error" : "border-border-strong",
        )}
        onDragOver={(event) => {
          if (!canDrop || !event.dataTransfer.types.includes("Files")) return
          event.preventDefault()
          event.dataTransfer.dropEffect = "copy"
        }}
        onDrop={(event) => {
          if (!canDrop || !event.dataTransfer.files.length) return
          event.preventDefault()
          onSelect(Array.from(event.dataTransfer.files))
        }}
      >
        <img
          src={receiptUpload}
          width={24}
          height={24}
          alt=""
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-9 w-full font-semibold sm:hidden"
          aria-describedby={helpId}
          onClick={() => camera.current?.click()}
        >
          {t("receipt.camera")}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-9 w-full font-semibold sm:w-auto"
          aria-describedby={helpId}
          ref={pickerButton}
          onClick={() => picker.current?.click()}
        >
          <span className="sm:hidden">{t("receipt.gallery")}</span>
          <span className="hidden sm:inline">{t("receipt.choose")}</span>
        </Button>
        <p
          id={`${id}-hint`}
          className="text-center text-sm text-muted-foreground"
        >
          {t("receipt.hint")}
        </p>
      </div>
    </>
  )
}
