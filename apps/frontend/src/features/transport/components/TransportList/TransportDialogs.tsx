import type { TermTransport } from "@/features/transport/api/transport"
import { DeleteTransportDialog } from "@/features/transport/components/DeleteTransportDialog"
import { TransportDialog } from "@/features/transport/components/TransportDialog"
import type { useTransportDialogs } from "@/features/transport/components/TransportList/hooks/useTransportDialogs"

type TransportDialogsProps = {
  eventId: string
  term: TermTransport
  /** All terms of the event: a connection can be copied from the others. */
  terms: TermTransport[]
  dialogs: ReturnType<typeof useTransportDialogs>
}

export function TransportDialogs({ eventId, term, terms, dialogs }: TransportDialogsProps) {
  const { editor, deleting, closeEditor, closeDelete } = dialogs
  const hasOwn = term.transports.some((item) => item.kind === "OWN")
  const copyable = terms
    .filter((item) => item.termId !== term.termId)
    .flatMap((item) => item.transports.filter((transport) => transport.kind === "SCHEDULED"))

  return (
    <>
      {editor ? (
        <TransportDialog
          key={editor.transport?.id ?? `new-${editor.kind}`}
          eventId={eventId}
          term={term}
          kind={editor.kind}
          transport={editor.transport}
          canAddOwn={!hasOwn}
          copyable={copyable}
          onClose={closeEditor}
        />
      ) : null}
      {deleting ? (
        <DeleteTransportDialog
          eventId={eventId}
          transport={deleting}
          onClose={closeDelete}
        />
      ) : null}
    </>
  )
}
