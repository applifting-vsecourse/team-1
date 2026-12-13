import { useEffect, useState } from "react"

import type { ProgramBlock } from "@/features/program/api/program"

/**
 * Gives the focus back to a block moved from the keyboard. The mutation settles before the moved
 * block is on screen, so this waits for the render that has it. `onHidden` must be stable.
 */
export function useMovedBlockFocus(onHidden: (target: { date: string; id: string }) => void) {
  const [moved, setMoved] = useState<ProgramBlock | null>(null)

  useEffect(() => {
    if (!moved || document.activeElement !== document.body) return
    const id = CSS.escape(moved.id)
    const handle = document.querySelector<HTMLButtonElement>(`[data-program-move="${id}"]`)
    if (handle) {
      handle.focus()
      return
    }
    // A third concurrent block has no tile of its own: its "+N" takes the focus and the highlight.
    document.querySelector<HTMLButtonElement>(`[data-program-hidden~="${id}"]`)?.focus()
    onHidden({ date: moved.date, id: moved.id })
  }, [moved, onHidden])

  return setMoved
}
