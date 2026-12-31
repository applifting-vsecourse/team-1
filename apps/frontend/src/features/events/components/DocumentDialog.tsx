import { useId, useRef, useState } from "react"
import { useMutation } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { PendingButton } from "@/components/atoms/PendingButton"
import { DateField } from "@/components/molecules/DateField"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { isIsoDate } from "@/lib/date-input"
import { MAX_DOCUMENT_BYTES } from "@/lib/documents"
import { notify } from "@/lib/notify"

import { saveEventDocument, type EventDocument } from "@/features/events/api/documents"

/**
 * Adds a required document of the event or edits one: name, optional deadline, optional PDF form
 * to print and the „Nahrává se online“ switch.
 */
// Figma (Design system v2): #62 Nastavení · dialog dokumentu · přidat · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28437-62205 (360 px: 28437-62517)
// Figma (Design system v2): #62 Nastavení · dialog dokumentu · upravit · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28437-62752 (360 px: 28437-63066)
// Figma (Design system v2): #62 Nastavení · dialog dokumentu · chyba ve formuláři · https://www.figma.com/design/6MuZPIqmrziZoZwyqEKsyK/Design-system-v2?node-id=28437-63303 (360 px: 28437-63614)
export function DocumentDialog({
  eventId,
  document,
  onClose,
  onSaved,
}: {
  eventId: string
  /** `null` adds a document. */
  document: EventDocument | null
  onClose: () => void
  onSaved: () => void
}) {
  const { t } = useTranslation(["documents", "errors"])
  const ids = useId()
  const picker = useRef<HTMLInputElement>(null)
  const [name, setName] = useState(document?.name ?? "")
  const [dueDate, setDueDate] = useState(document?.dueDate ?? "")
  const [isOnline, setOnline] = useState(document?.acceptsUpload ?? false)
  const [form, setForm] = useState<File | null>(null)
  const [isFormRemoved, setFormRemoved] = useState(false)
  const [fileError, setFileError] = useState<string | null>(null)
  const [isSubmitted, setSubmitted] = useState(false)

  const save = useMutation({
    mutationFn: () =>
      saveEventDocument(
        eventId,
        document?.id ?? null,
        {
          name: name.trim(),
          dueDate: dueDate === "" ? null : dueDate,
          acceptsUpload: isOnline,
          ...(isFormRemoved ? { removeForm: true } : {}),
        },
        form,
      ),
    onSuccess: () => {
      notify.success(t("documents:settings.saved"))
      onSaved()
    },
  })

  const nameError = isSubmitted && name.trim() === "" ? t("documents:dialog.nameRequired") : null
  const dateError =
    isSubmitted && dueDate !== "" && !isIsoDate(dueDate)
      ? t("documents:dialog.dueDateInvalid")
      : null
  const hasStoredForm = document?.hasForm === true && !isFormRemoved && form === null
  const pickForm = (file: File) => {
    if (file.size > MAX_DOCUMENT_BYTES) return setFileError(t("errors:DOCUMENT_FILE_TOO_LARGE"))
    if (file.type !== "application/pdf") return setFileError(t("errors:DOCUMENT_FORM_INVALID_TYPE"))
    setFileError(null)
    setFormRemoved(false)
    setForm(file)
  }

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !save.isPending) onClose()
      }}
    >
      <DialogContent
        className="max-h-[90dvh] gap-4 overflow-y-auto p-4 sm:max-w-120 sm:p-6"
        closeButtonDisabled={save.isPending}
      >
        <DialogHeader>
          <DialogTitle>
            {t(document ? "documents:dialog.editTitle" : "documents:dialog.addTitle")}
          </DialogTitle>
          <DialogDescription>
            {t(document ? "documents:dialog.editDescription" : "documents:dialog.addDescription")}
          </DialogDescription>
        </DialogHeader>
        <form
          noValidate
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            setSubmitted(true)
            if (name.trim() === "" || (dueDate !== "" && !isIsoDate(dueDate))) return
            save.mutate()
          }}
        >
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${ids}-name`}>{t("documents:dialog.name")}</Label>
            <Input
              id={`${ids}-name`}
              value={name}
              maxLength={100}
              placeholder={t("documents:dialog.namePlaceholder")}
              aria-invalid={nameError !== null}
              aria-describedby={nameError ? `${ids}-name-error` : undefined}
              onChange={(event) => setName(event.target.value)}
            />
            {nameError ? (
              <p
                id={`${ids}-name-error`}
                role="alert"
                className="text-sm text-field-error"
              >
                {nameError}
              </p>
            ) : null}
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${ids}-due`}>{t("documents:dialog.dueDate")}</Label>
            <DateField
              id={`${ids}-due`}
              isCompact
              value={dueDate}
              aria-invalid={dateError !== null}
              onChange={setDueDate}
            />
            {dateError ? (
              <p
                role="alert"
                className="text-sm text-field-error"
              >
                {dateError}
              </p>
            ) : null}
          </div>
          <div className="flex flex-col gap-2">
            <Label>{t("documents:dialog.form")}</Label>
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
                if (file) pickForm(file)
              }}
            />
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-dashed border-border-strong p-3">
              {form || hasStoredForm ? (
                <span className="min-w-0 flex-1 text-sm wrap-anywhere">
                  {form?.name ?? document?.formFileName}
                </span>
              ) : null}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => picker.current?.click()}
              >
                {t("documents:dialog.chooseFile")}
              </Button>
              {form || hasStoredForm ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setForm(null)
                    setFormRemoved(true)
                  }}
                >
                  {t("documents:dialog.removeForm")}
                </Button>
              ) : null}
            </div>
            <p className="text-sm text-muted-foreground">{t("documents:dialog.formHint")}</p>
            {fileError ? (
              <p
                role="alert"
                className="text-sm text-field-error"
              >
                {fileError}
              </p>
            ) : null}
          </div>
          <div className="flex items-center gap-3">
            <Switch
              id={`${ids}-online`}
              checked={isOnline}
              onCheckedChange={setOnline}
            />
            <Label
              htmlFor={`${ids}-online`}
              className="font-normal"
            >
              {t("documents:dialog.online")}
            </Label>
          </div>
          {save.isError ? (
            <p
              role="alert"
              className="text-sm text-field-error"
            >
              {save.error.message}
            </p>
          ) : null}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={save.isPending}
              onClick={onClose}
            >
              {t("documents:dialog.cancel")}
            </Button>
            <PendingButton
              type="submit"
              isPending={save.isPending}
            >
              {t(save.isError && form ? "documents:dialog.retry" : "documents:dialog.save")}
            </PendingButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
