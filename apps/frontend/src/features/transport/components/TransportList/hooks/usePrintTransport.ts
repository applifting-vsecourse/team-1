import { useQueryClient } from "@tanstack/react-query"
import { useTranslation } from "react-i18next"

import { usePrintChecklist } from "@/hooks/usePrintChecklist"

import {
  transportParticipantsQueryOptions,
  type TransportSummary,
} from "@/features/transport/api/transport"
import { transportChecklist } from "@/features/transport/components/TransportList/lib/transportChecklist"

/** Prints the checklist of one connection from freshly loaded participants. */
export function usePrintTransport(eventId: string, eventName: string) {
  const { t } = useTranslation("transport")
  const client = useQueryClient()
  const { checklist, isPreparing, print } = usePrintChecklist()

  const printTransport = (transport: TransportSummary) => {
    void print(async () => {
      const data = await client.fetchQuery({
        ...transportParticipantsQueryOptions(eventId, transport.id, true),
        staleTime: 0,
      })
      return transportChecklist(t, eventName, transport, data)
    })
  }

  return { checklist, isPreparing, printTransport }
}
