import { useEffect, useRef, useState } from "react"

import type { ProgramBlock, TermProgram } from "@/features/program/api/program"

type Move = { block: ProgramBlock; hasFocus: boolean; isReleased: boolean }

/**
 * Gives the focus back to a block moved from the keyboard. The mutation settles before the moved
 * block is on screen, and the reload after it can fail, so this waits for the `terms` that have the
 * block in its new place. `onHidden` must be stable.
 */
export function useMovedBlockFocus(
  terms: TermProgram[] | undefined,
  onHidden: (id: string) => void,
) {
  const pending = useRef<Move | null>(null)
  const [request, setRequest] = useState(0)

  // While waiting, a click or the focus put elsewhere by the user ends the claim on the focus.
  useEffect(() => {
    const release = () => {
      if (pending.current) pending.current.isReleased = true
    }
    const releaseOnFocus = ({ target }: FocusEvent) => {
      if ((target as HTMLElement).dataset.programMove !== pending.current?.block.id) release()
    }
    document.addEventListener("pointerdown", release, true)
    document.addEventListener("focusin", releaseOnFocus)
    return () => {
      document.removeEventListener("pointerdown", release, true)
      document.removeEventListener("focusin", releaseOnFocus)
    }
  }, [])

  useEffect(() => {
    const move = pending.current
    if (!move) return
    const { block, hasFocus, isReleased } = move
    // Focus the user has since put elsewhere stays there; the highlight does not depend on it.
    const shouldTakeFocus = hasFocus && !isReleased && document.activeElement === document.body
    const id = CSS.escape(block.id)
    const handle = document.querySelector<HTMLButtonElement>(`[data-program-move="${id}"]`)
    const isLoaded = terms?.some((term) =>
      term.blocks.some(
        (item) =>
          item.id === block.id &&
          item.date === block.date &&
          item.startTime === block.startTime &&
          item.endTime === block.endTime,
      ),
    )
    if (!isLoaded) {
      // Still the old program: the focus stays on the block where it is shown for now.
      if (shouldTakeFocus) handle?.focus()
      return
    }
    pending.current = null
    if (handle) {
      if (shouldTakeFocus) handle.focus()
      return
    }
    // A third concurrent block has no tile of its own: its "+N" takes the focus and the highlight.
    const hidden = document.querySelector<HTMLButtonElement>(`[data-program-hidden~="${id}"]`)
    if (!hasFocus && !hidden) return
    if (shouldTakeFocus) hidden?.focus()
    onHidden(block.id)
  }, [request, terms, onHidden])

  // `hasFocus: false` only highlights a block that ends up in a "+N", without moving the focus.
  return (block: ProgramBlock, hasFocus = true) => {
    pending.current = { block, hasFocus, isReleased: false }
    setRequest((count) => count + 1)
  }
}
