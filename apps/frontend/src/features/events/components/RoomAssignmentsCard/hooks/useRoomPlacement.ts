import { useState } from "react"

/** The room somebody was just placed in; every placement has a new number, which replays the mark. */
export function useRoomPlacement(termId: string) {
  const [placement, setPlacement] = useState<{ roomId: string; termId: string; sequence: number }>()
  const markPlaced = (roomId: string) =>
    setPlacement((previous) => ({
      roomId,
      termId,
      sequence: (previous?.sequence ?? 0) + 1,
    }))
  const placementSequence = (roomId: string) =>
    placement?.roomId === roomId && placement.termId === termId ? placement.sequence : undefined
  return { markPlaced, placementSequence }
}
