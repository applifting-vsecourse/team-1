import type { Ref } from "react"
import { useTranslation } from "react-i18next"

import { Input } from "@/components/ui/input"

import { photoTypes, receiptTypes } from "@/features/economics/hooks/useExpenseReceiptDraft"

export function ExpenseReceiptInput({
  isCamera = false,
  ref,
  hasErrors,
  helpId,
  isDisabled,
  onSelect,
}: {
  isCamera?: boolean
  ref: Ref<HTMLInputElement>
  hasErrors: boolean
  helpId: string
  isDisabled: boolean
  onSelect: (files: File[]) => void
}) {
  const { t } = useTranslation("economics")
  return (
    <Input
      ref={ref}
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
}
