import { useRef } from "react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"

import { DocumentFieldError } from "./DocumentFieldError"

/** The optional PDF form to print: pick a file, replace it or remove it. */
export function DocumentFormField({
  hasForm,
  formName,
  error,
  onPick,
  onRemove,
}: {
  hasForm: boolean
  formName: string | null
  error: string | null
  onPick: (file: File) => void
  onRemove: () => void
}) {
  const { t } = useTranslation("documents")
  const picker = useRef<HTMLInputElement>(null)
  return (
    <div className="flex flex-col gap-2">
      <Label>{t("dialog.form")}</Label>
      <input
        ref={picker}
        type="file"
        accept="application/pdf"
        className="hidden"
        tabIndex={-1}
        data-testid="document-form-input"
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ""
          if (file) onPick(file)
        }}
      />
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-dashed border-border-strong p-3">
        {hasForm ? <span className="min-w-0 flex-1 text-sm wrap-anywhere">{formName}</span> : null}
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => picker.current?.click()}
        >
          {t("dialog.chooseFile")}
        </Button>
        {hasForm ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onRemove}
          >
            {t("dialog.removeForm")}
          </Button>
        ) : null}
      </div>
      <p className="text-sm text-muted-foreground">{t("dialog.formHint")}</p>
      <DocumentFieldError message={error} />
    </div>
  )
}
