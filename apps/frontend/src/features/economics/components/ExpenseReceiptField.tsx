import { useId, useRef } from "react"
import { useTranslation } from "react-i18next"

import receiptUpload from "@/assets/economics/receipt-upload.svg"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"

import {
  maxNewReceipts,
  photoTypes,
  receiptTypes,
  type ReceiptFileError,
  type useExpenseReceiptDraft,
} from "@/features/economics/hooks/useExpenseReceiptDraft"

import { ExpenseReceiptFile } from "./ExpenseReceiptFile"

// Figma (Design system v2): Dialog výdaje · víc účtenek · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28017-31806 (360 px: 28017-32340, error: 28017-32685 / 28017-33220)
export function ExpenseReceiptField({
  draft,
  serverError,
  isDisabled,
  onSelect,
  onChange,
}: {
  draft: ReturnType<typeof useExpenseReceiptDraft>
  serverError?: ReceiptFileError
  isDisabled: boolean
  onSelect: (files: File[]) => void
  onChange: () => void
}) {
  const { t } = useTranslation("economics")
  const id = useId()
  const pickerButton = useRef<HTMLButtonElement>(null)
  const picker = useRef<HTMLInputElement>(null)
  const camera = useRef<HTMLInputElement>(null)
  const hasReceipts = draft.visibleStored.length > 0 || draft.pending.length > 0
  const canDrop = !isDisabled && !hasReceipts
  const errors = serverError ? [...draft.errors, serverError] : draft.errors
  const hasErrors = errors.length > 0 || draft.hasExceededLimit
  const helpId = hasErrors ? `${id}-hint ${id}-error` : `${id}-hint`
  const fileInput = (isCamera: boolean) => (
    <Input
      ref={isCamera ? camera : picker}
      type="file"
      accept={(isCamera ? photoTypes : receiptTypes).join(",")}
      capture={isCamera ? "environment" : undefined}
      multiple={!isCamera}
      aria-label={t(isCamera ? "receipt.camera" : "receipt.label")}
      aria-invalid={hasErrors}
      aria-describedby={helpId}
      className="hidden"
      disabled={isDisabled}
      onChange={(event) => {
        const files = Array.from(event.currentTarget.files ?? [])
        if (files.length) onSelect(files)
        event.currentTarget.value = ""
      }}
    />
  )

  return (
    <div
      className="space-y-2"
      role="group"
      aria-labelledby={id}
    >
      <Label id={id}>{t("receipt.label")}</Label>
      {fileInput(false)}
      {fileInput(true)}
      {hasReceipts && (
        <ul className="space-y-2">
          {draft.visibleStored.map(({ id, fileName, contentType }) => (
            <ExpenseReceiptFile
              key={`stored-${id}`}
              fileName={fileName}
              contentType={contentType}
              isDisabled={isDisabled}
              onRemove={() => {
                pickerButton.current?.focus()
                draft.removeStored(id)
                onChange()
              }}
            />
          ))}
          {draft.pending.map(({ id, file }) => (
            <ExpenseReceiptFile
              key={`new-${id}`}
              fileName={file.name}
              contentType={file.type}
              isDisabled={isDisabled}
              onRemove={() => {
                pickerButton.current?.focus()
                draft.removePending(id)
                onChange()
              }}
            />
          ))}
        </ul>
      )}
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
      {hasErrors && (
        <div
          id={`${id}-error`}
          role="alert"
          className="text-sm break-words text-field-error"
        >
          {errors.map(({ code, fileName }, index) => (
            <p key={`${index}-${fileName}`}>{t(`receipt.${code}`, { fileName })}</p>
          ))}
          {draft.hasExceededLimit && <p>{t("receipt.tooMany", { limit: maxNewReceipts })}</p>}
        </div>
      )}
    </div>
  )
}
