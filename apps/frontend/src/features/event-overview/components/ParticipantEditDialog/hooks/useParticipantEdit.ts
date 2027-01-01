import { useMemo } from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"

import { notify } from "@/lib/notify"

import { saveApplicationDetails } from "@/features/event-overview/api/payments"
import { overviewKeys } from "@/features/event-overview/api/queryKeys"
import {
  createParticipantEditSchema,
  participantEditDraft,
  toEditApplicationInput,
  type EditedParticipant,
  type ParticipantEditDraft,
  type ParticipantEditValues,
} from "@/features/event-overview/components/ParticipantEditDialog/lib/participant-edit"

/** The form of the participant's details and its save; the dialog closes once they are saved. */
export function useParticipantEdit(application: EditedParticipant, onClose: () => void) {
  const { t } = useTranslation("eventOverview")
  const client = useQueryClient()
  const schema = useMemo(() => createParticipantEditSchema(t), [t])
  const form = useForm<ParticipantEditDraft, unknown, ParticipantEditValues>({
    resolver: zodResolver(schema),
    defaultValues: participantEditDraft(application),
  })
  const mutation = useMutation({
    mutationFn: (values: ParticipantEditValues) =>
      saveApplicationDetails(application.id, toEditApplicationInput(values, application)),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: overviewKeys.all() })
      notify.success(t("editDetails.saved"))
      onClose()
    },
  })
  const submit = form.handleSubmit((values) => {
    if (!mutation.isPending) mutation.mutate(values)
  })
  return { form, submit, isPending: mutation.isPending, error: mutation.error }
}
