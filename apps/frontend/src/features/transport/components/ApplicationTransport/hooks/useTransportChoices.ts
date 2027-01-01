import { useState } from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { notify } from "@/lib/notify"
import { organizerKeys, participantKeys } from "@/lib/queryKeys"

import {
  applicationTransportQueryOptions,
  chooseTransport,
  transportKeys,
  type TransportRole,
} from "@/features/transport/api/transport"
import { keepOfferedChoices } from "@/features/transport/components/ApplicationTransport/lib/offered-choices"

/** The choices changed in the dialog and their saving. */
export function useTransportChoices({
  applicationId,
  writer,
  eventId,
  onSaved,
}: {
  applicationId: string
  writer: TransportRole
  eventId?: string
  onSaved: () => Promise<void>
}) {
  const { t } = useTranslation("transport")
  const client = useQueryClient()
  // What was changed in this dialog: term → transport id or own.
  const [changes, setChanges] = useState<Record<string, string>>({})
  const mutation = useMutation({
    mutationFn: async () => {
      await Promise.all(
        Object.entries(changes).map(([termId, id]) =>
          chooseTransport(applicationId, termId, id, writer),
        ),
      )
    },
    onError: async () => {
      // A transport may have been deleted meanwhile: show what is still on offer.
      await client.invalidateQueries({ queryKey: transportKeys.application(applicationId, writer) })
      // Drop choices that are no longer on offer, keep the valid ones.
      const fresh = client.getQueryData(
        applicationTransportQueryOptions(applicationId, writer).queryKey,
      )
      if (!fresh) return
      setChanges((current) => keepOfferedChoices(current, fresh.terms))
    },
    onSuccess: async () => {
      setChanges({})
      notify.success(t("saved"))
      void client.invalidateQueries({ queryKey: transportKeys.application(applicationId, writer) })
      if (eventId) void client.invalidateQueries({ queryKey: transportKeys.event(eventId) })
      void client.invalidateQueries({ queryKey: participantKeys.all() })
      void client.invalidateQueries({ queryKey: organizerKeys.all() })
      // Saved and confirmed: back to the application, there is nothing more to do here.
      await onSaved()
    },
  })

  const choose = (termId: string, transportId: string) => {
    setChanges((current) => ({ ...current, [termId]: transportId }))
  }

  return { changes, choose, mutation }
}
