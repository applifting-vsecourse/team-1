import { useId, useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Pencil, Trash2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { formatDate } from "@/lib/date"
import { notify } from "@/lib/notify"
import { documentKeys } from "@/lib/queryKeys"

import { saveEventDocument, type EventDocument } from "@/features/events/api/documents"
import { DeleteDocumentDialog } from "@/features/events/components/DeleteDocumentDialog"

/** One required document: its name, deadline and form, the „Nahrává se online“ switch and „Upravit“. */
export function DocumentSettingsRow({
  eventId,
  document,
  onEdit,
}: {
  eventId: string
  document: EventDocument
  onEdit: () => void
}) {
  const { t } = useTranslation("documents")
  const client = useQueryClient()
  const switchId = useId()
  const [isDeleting, setDeleting] = useState(false)
  const toggle = useMutation({
    mutationFn: (isOnline: boolean) =>
      saveEventDocument(
        eventId,
        document.id,
        { name: document.name, dueDate: document.dueDate, acceptsUpload: isOnline },
        null,
      ),
    onSuccess: (_, isOnline) => {
      if (isOnline) notify.success(t("settings.onlineOn"))
    },
    onSettled: () => client.invalidateQueries({ queryKey: documentKeys.event(eventId) }),
  })
  const date = document.dueDate ? formatDate(document.dueDate) : null
  const line = date
    ? t(document.hasForm ? "settings.dueLineForm" : "settings.dueLine", { date })
    : t(document.hasForm ? "settings.noDueLineForm" : "settings.noDueLine")

  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3">
      <div className="flex min-w-0 flex-1 basis-56 flex-col gap-0.5">
        <span className="font-semibold wrap-anywhere">{document.name}</span>
        <span className="text-sm text-muted-foreground">{line}</span>
        {toggle.isError ? (
          <span
            role="alert"
            className="text-sm text-field-error"
          >
            {toggle.error.message}
          </span>
        ) : null}
      </div>
      <div className="flex w-full items-center justify-between gap-4 sm:w-auto sm:justify-end">
        <div className="flex items-center gap-3">
          <Switch
            id={switchId}
            checked={document.acceptsUpload}
            disabled={toggle.isPending}
            onCheckedChange={(isChecked) => toggle.mutate(isChecked)}
          />
          <Label
            htmlFor={switchId}
            className="text-sm font-normal"
          >
            {t("settings.online")}
            <span className="sr-only">: {document.name}</span>
          </Label>
        </div>
        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={`${t("settings.edit")}: ${document.name}`}
            onClick={onEdit}
          >
            <Pencil aria-hidden />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={t("settings.deleteLabel", { name: document.name })}
            onClick={() => setDeleting(true)}
          >
            <Trash2 aria-hidden />
          </Button>
        </div>
      </div>
      {isDeleting ? (
        <DeleteDocumentDialog
          eventId={eventId}
          document={document}
          onClose={() => setDeleting(false)}
          onDeleted={() => {
            setDeleting(false)
            void client.invalidateQueries({ queryKey: documentKeys.event(eventId) })
          }}
        />
      ) : null}
    </li>
  )
}
