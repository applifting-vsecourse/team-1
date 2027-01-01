import { useMemo, useState, type BaseSyntheticEvent } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useBlocker, useNavigate } from "@tanstack/react-router"
import { useForm, useWatch } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { ROUTES } from "@/app/routes"
import { notify } from "@/lib/notify"
import { normalizePhone } from "@/lib/phone"
import { participantKeys } from "@/lib/queryKeys"

import {
  saveApplicationEdit,
  type EditableApplication,
} from "@/features/participant/api/applicationEdit"
import {
  changedFields,
  toFormValues,
  type ChangedFields,
} from "@/features/participant/components/EditApplicationForm/lib/edit-changes"
import {
  createEditSchema,
  type EditFormInput,
  type EditFormOutput,
} from "@/features/participant/components/EditApplicationForm/lib/edit-schema"

/** The form of the edit, its save and the guard against leaving with unsaved changes. */
export function useEditApplicationForm(applicationId: string, initial: EditableApplication) {
  const { t } = useTranslation("participant")
  const client = useQueryClient()
  const navigate = useNavigate()
  const detail = { to: ROUTES.participant.application, params: { applicationId } } as const
  // An empty name is stopped by the browser (`required`), so the form has no message for it.
  const schema = useMemo(
    () =>
      createEditSchema({
        birthDateInvalid: t("edit.birthDateInvalid"),
        accommodationRequestTooLong: t("edit.accommodationRequestTooLong"),
        phoneInvalid: t("edit.phoneInvalid"),
      }),
    [t],
  )
  const serverValues = useMemo(() => toFormValues(initial), [initial])
  const form = useForm<EditFormInput, unknown, EditFormOutput>({
    resolver: zodResolver(schema),
    // Untouched fields follow refreshed server data; only local edits override it.
    values: serverValues,
    resetOptions: { keepDirtyValues: true },
  })
  const [firstName, lastName, birthDate, pronouns, phone, hasAccommodation, note] = useWatch({
    control: form.control,
    name: [
      "firstName",
      "lastName",
      "birthDate",
      "pronouns",
      "phone",
      "individualAccommodation",
      "accommodationRequest",
    ],
  })
  const [failedFields, setFailedFields] = useState<ChangedFields | null>(null)
  const mutation = useMutation({
    mutationFn: (values: EditFormOutput) =>
      saveApplicationEdit(applicationId, {
        firstName: values.firstName,
        lastName: values.lastName,
        birthDate: values.birthDate,
        ...(changed.pronouns ? { pronouns: values.pronouns ?? null } : {}),
        phone: normalizePhone(values.phone) === null ? null : values.phone.trim(),
        individualAccommodation: values.individualAccommodation,
        // The note belongs to the request: without it none is sent.
        accommodationRequest: values.individualAccommodation ? values.accommodationRequest : null,
      }),
    onSuccess: async () => {
      // The result is a toast over the application detail; there is no result page.
      notify.success(t("edit.toast.saved"))
      // The save is done, so leaving the form must not ask to discard the changes.
      await navigate({ ...detail, ignoreBlocker: true })
      await client.invalidateQueries({ queryKey: participantKeys.applications() })
    },
  })
  const changed = changedFields(initial, {
    firstName,
    lastName,
    birthDate,
    pronouns,
    phone,
    individualAccommodation: hasAccommodation,
    accommodationRequest: note,
  })
  const isChanged = Object.values(changed).some(Boolean)
  const blocker = useBlocker({
    shouldBlockFn: ({ current, next }) => current.pathname !== next.pathname,
    disabled: !isChanged || mutation.isSuccess,
    withResolver: true,
  })
  const save = (event: BaseSyntheticEvent) =>
    form.handleSubmit((values) => {
      setFailedFields(changed)
      mutation.mutate(values)
    })(event)

  return {
    detail,
    form,
    save,
    mutation,
    blocker,
    isChanged,
    hasAccommodation,
    noteLength: note.length,
    visibleFields: mutation.isError && failedFields ? failedFields : changed,
  }
}
