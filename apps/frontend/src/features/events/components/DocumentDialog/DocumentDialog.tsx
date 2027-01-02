import { useId } from "react"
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

import type { EventDocument } from "@/features/events/api/documents"

import { DocumentFieldError } from "./DocumentFieldError"
import { DocumentFormField } from "./DocumentFormField"
import { useDocumentDialog } from "./hooks/useDocumentDialog"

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
  const { t } = useTranslation("documents")
  const ids = useId()
  const fields = useDocumentDialog({ eventId, document, onSaved })

  return (
    <Dialog
      open
      onOpenChange={(isOpen) => {
        if (!isOpen && !fields.isSaving) onClose()
      }}
    >
      <DialogContent
        className="max-h-[90dvh] gap-4 overflow-y-auto p-4 sm:max-w-120 sm:p-6"
        closeButtonDisabled={fields.isSaving}
      >
        <DialogHeader>
          <DialogTitle>{t(document ? "dialog.editTitle" : "dialog.addTitle")}</DialogTitle>
          <DialogDescription>
            {t(document ? "dialog.editDescription" : "dialog.addDescription")}
          </DialogDescription>
        </DialogHeader>
        <form
          noValidate
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            fields.submit()
          }}
        >
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${ids}-name`}>{t("dialog.name")}</Label>
            <Input
              id={`${ids}-name`}
              value={fields.name}
              maxLength={100}
              placeholder={t("dialog.namePlaceholder")}
              aria-invalid={fields.nameError !== null}
              aria-describedby={fields.nameError ? `${ids}-name-error` : undefined}
              onChange={(event) => fields.setName(event.target.value)}
            />
            <DocumentFieldError
              id={`${ids}-name-error`}
              message={fields.nameError}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${ids}-due`}>{t("dialog.dueDate")}</Label>
            <DateField
              id={`${ids}-due`}
              isCompact
              value={fields.dueDate}
              aria-invalid={fields.dateError !== null}
              onChange={fields.setDueDate}
            />
            <DocumentFieldError message={fields.dateError} />
          </div>
          <DocumentFormField
            hasForm={fields.hasForm}
            formName={fields.formName}
            error={fields.fileError}
            onPick={fields.pickForm}
            onRemove={fields.removeForm}
          />
          <div className="flex items-center gap-3">
            <Switch
              id={`${ids}-online`}
              checked={fields.isOnline}
              onCheckedChange={fields.setOnline}
            />
            <Label
              htmlFor={`${ids}-online`}
              className="font-normal"
            >
              {t("dialog.online")}
            </Label>
          </div>
          <DocumentFieldError message={fields.saveError} />
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={fields.isSaving}
              onClick={onClose}
            >
              {t("dialog.cancel")}
            </Button>
            <PendingButton
              type="submit"
              isPending={fields.isSaving}
            >
              {t(fields.isRetry ? "dialog.retry" : "dialog.save")}
            </PendingButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
