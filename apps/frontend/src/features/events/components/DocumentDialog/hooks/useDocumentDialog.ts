import { useState } from "react"
import { useMutation } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { isIsoDate } from "@/lib/date-input"
import { MAX_DOCUMENT_BYTES } from "@/lib/documents"
import { notify } from "@/lib/notify"

import { saveEventDocument, type EventDocument } from "@/features/events/api/documents"

/** What is filled in about a document of the event, its errors and the save. */
export function useDocumentDialog({
  eventId,
  document,
  onSaved,
}: {
  eventId: string
  document: EventDocument | null
  onSaved: () => void
}) {
  const { t } = useTranslation(["documents", "errors"])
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

  const isNameMissing = name.trim() === ""
  const isDateInvalid = dueDate !== "" && !isIsoDate(dueDate)
  const storedFormName = document?.hasForm && !isFormRemoved ? document.formFileName : null

  return {
    name,
    setName,
    nameError: isSubmitted && isNameMissing ? t("documents:dialog.nameRequired") : null,
    dueDate,
    setDueDate,
    dateError: isSubmitted && isDateInvalid ? t("documents:dialog.dueDateInvalid") : null,
    isOnline,
    setOnline,
    hasForm: form !== null || (document?.hasForm === true && !isFormRemoved),
    formName: form?.name ?? storedFormName,
    fileError,
    pickForm: (file: File) => {
      if (file.size > MAX_DOCUMENT_BYTES) return setFileError(t("errors:DOCUMENT_FILE_TOO_LARGE"))
      if (file.type !== "application/pdf") {
        return setFileError(t("errors:DOCUMENT_FORM_INVALID_TYPE"))
      }
      setFileError(null)
      setFormRemoved(false)
      setForm(file)
    },
    removeForm: () => {
      setForm(null)
      setFormRemoved(true)
    },
    submit: () => {
      setSubmitted(true)
      if (!isNameMissing && !isDateInvalid) save.mutate()
    },
    isSaving: save.isPending,
    saveError: save.error?.message ?? null,
    isRetry: save.isError && form !== null,
  }
}
