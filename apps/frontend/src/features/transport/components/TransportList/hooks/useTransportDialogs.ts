import { useState } from "react"

import type { TransportKind, TransportSummary } from "@/features/transport/api/transport"

export type TransportEditor = { kind: TransportKind; transport?: TransportSummary }

/** Which connection is being added or edited and which one deleted. */
export function useTransportDialogs() {
  const [editor, setEditor] = useState<TransportEditor | null>(null)
  const [deleting, setDeleting] = useState<TransportSummary | null>(null)

  return {
    editor,
    deleting,
    add: () => setEditor({ kind: "SCHEDULED" }),
    edit: (transport: TransportSummary) => setEditor({ kind: transport.kind, transport }),
    remove: setDeleting,
    closeEditor: () => setEditor(null),
    closeDelete: () => setDeleting(null),
  }
}
