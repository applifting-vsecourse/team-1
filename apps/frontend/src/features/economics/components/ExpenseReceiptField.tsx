import { useId, useRef } from "react"
import { FileTextIcon, ImageIcon, RefreshCw, Trash2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { cn } from "@/lib/utils"

const photoTypes = ["image/jpeg", "image/png"]
const receiptTypes = [...photoTypes, "application/pdf"]
const maxReceiptSize = 5 * 1024 * 1024

type ReceiptError = "tooLarge" | "invalidType"

export function receiptFileError(file: File): ReceiptError | undefined {
  if (file.size > maxReceiptSize) return "tooLarge"
  if (!file.size || !receiptTypes.includes(file.type)) return "invalidType"
}

// Figma (Design system v2): #824 receipt field · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=27782-151860 (360 px: 27782-155110, error: 28017-31012 / 28017-31504, attached: 27782-152063 / 27782-155229)
export function ExpenseReceiptField({
  fileName,
  contentType,
  error,
  isDisabled,
  onSelect,
  onRemove,
}: {
  fileName?: string
  contentType?: string
  error?: ReceiptError
  isDisabled: boolean
  onSelect: (file: File) => void
  onRemove: () => void
}) {
  const { t } = useTranslation("economics")
  const FileIcon = contentType === "application/pdf" ? FileTextIcon : ImageIcon
  const id = useId()
  const picker = useRef<HTMLInputElement>(null)
  const camera = useRef<HTMLInputElement>(null)
  const canDrop = !isDisabled && !fileName
  const fileInput = (isCamera: boolean) => (
    <Input
      ref={isCamera ? camera : picker}
      type="file"
      accept={(isCamera ? photoTypes : receiptTypes).join(",")}
      capture={isCamera ? "environment" : undefined}
      aria-label={t(isCamera ? "receipt.camera" : "receipt.label")}
      aria-invalid={Boolean(error)}
      aria-describedby={error ? `${id}-error` : undefined}
      className="hidden"
      onChange={(event) => {
        const file = event.currentTarget.files?.[0]
        if (file) onSelect(file)
        event.currentTarget.value = ""
      }}
    />
  )

  return (
    <div
      className="space-y-2"
      role="group"
      aria-labelledby={id}
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return
        event.preventDefault()
        event.dataTransfer.dropEffect = canDrop ? "copy" : "none"
      }}
      onDrop={(event) => {
        const file = event.dataTransfer.files[0]
        if (!file) return
        event.preventDefault()
        if (canDrop) onSelect(file)
      }}
    >
      <Label id={id}>{t("receipt.label")}</Label>
      {fileInput(false)}
      {fileInput(true)}
      {fileName ? (
        <div
          className={cn(
            "flex flex-wrap items-center gap-3 rounded-control border bg-wash p-3",
            error ? "border-field-error" : "border-transparent",
          )}
        >
          <span className="grid size-14 shrink-0 place-items-center rounded-control bg-card">
            <FileIcon
              className="size-6 text-muted-foreground"
              aria-hidden
            />
          </span>
          {/* On a phone the buttons take their own row under the file. */}
          <div className="contents sm:flex sm:min-w-0 sm:flex-1 sm:flex-col sm:gap-2">
            <p
              className="min-w-0 flex-1 truncate text-sm sm:flex-none"
              title={fileName}
            >
              {fileName}
            </p>
            <div className="flex w-full flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => picker.current?.click()}
              >
                <RefreshCw aria-hidden />
                {t("receipt.replace")}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onRemove}
              >
                <Trash2 aria-hidden />
                {t("receipt.remove")}
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <div
          className={cn(
            "flex flex-col items-center gap-2 rounded-control border border-dashed bg-wash p-4",
            error ? "border-field-error" : "border-border-strong",
          )}
        >
          <ImageIcon
            className="size-5 text-muted-foreground"
            aria-hidden
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-full sm:hidden"
            onClick={() => camera.current?.click()}
          >
            {t("receipt.camera")}
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-full sm:w-auto"
            onClick={() => picker.current?.click()}
          >
            {t("receipt.choose")}
          </Button>
          {error === "tooLarge" ? null : (
            <p className="text-center text-sm text-muted-foreground">{t("receipt.hint")}</p>
          )}
        </div>
      )}
      {error ? (
        <p
          id={`${id}-error`}
          role="alert"
          className="text-sm text-field-error"
        >
          {t(`receipt.${error}`)}
        </p>
      ) : null}
    </div>
  )
}
