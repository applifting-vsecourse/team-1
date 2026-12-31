import { useId, useRef } from "react"
import { useTranslation } from "react-i18next"

import { Label } from "@/components/ui/label"

import {
  maxNewReceipts,
  type ReceiptFileError,
  type useExpenseReceiptDraft,
} from "@/features/economics/hooks/useExpenseReceiptDraft"

import { ExpenseReceiptFile } from "./ExpenseReceiptFile"
import { ExpenseReceiptUpload } from "./ExpenseReceiptUpload"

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
  const focusPicker = () => pickerButton.current?.focus()
  const hasReceipts = draft.visibleStored.length > 0 || draft.pending.length > 0
  const errors = serverError ? [...draft.errors, serverError] : draft.errors
  const hasErrors = errors.length > 0 || draft.hasExceededLimit
  const helpId = hasErrors ? `${id}-hint ${id}-error` : `${id}-hint`
  return (
    <div
      className="space-y-2"
      role="group"
      aria-labelledby={id}
    >
      <Label id={id}>{t("receipt.label")}</Label>
      {hasReceipts && (
        <ul className="space-y-2">
          {draft.visibleStored.map(({ id, fileName, contentType }) => (
            <ExpenseReceiptFile
              key={`stored-${id}`}
              isStored
              fileName={fileName}
              contentType={contentType}
              isDisabled={isDisabled}
              onRemoveFocus={focusPicker}
              onRemove={() => {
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
              onRemoveFocus={focusPicker}
              onRemove={() => {
                draft.removePending(id)
                onChange()
              }}
            />
          ))}
        </ul>
      )}
      <ExpenseReceiptUpload
        pickerButton={pickerButton}
        id={id}
        helpId={helpId}
        hasErrors={hasErrors}
        isDisabled={isDisabled}
        hasReceipts={hasReceipts}
        onSelect={onSelect}
      />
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
