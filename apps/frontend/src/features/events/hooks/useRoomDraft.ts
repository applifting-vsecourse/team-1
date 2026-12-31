import { useState } from "react"

import type { RoomDraft } from "@/features/events/lib/room-proposal"

/** The unsaved proposal of a distribution: one draft, valid only for the term it was made for. */
export function useRoomDraft(termId: string | undefined) {
  const [proposal, setProposal] = useState<{ termId: string; draft: RoomDraft } | null>(null)
  return {
    draft: proposal !== null && proposal.termId === termId ? proposal.draft : null,
    // A late answer about a draft that was replaced or dropped meanwhile is ignored.
    changeDraft: (draft: RoomDraft | null) =>
      setProposal((current) =>
        current === proposal ? (draft && termId ? { termId, draft } : null) : current,
      ),
    dropDraft: () => setProposal(null),
  }
}
