import type { MouseEvent } from "react"

/** A click anywhere on the row outside its buttons opens or closes it. */
export const onRowClick = (toggle: () => void) => (event: MouseEvent<HTMLTableRowElement>) => {
  // Portaled menu events bubble through React even though they are outside the row.
  if (
    event.target instanceof Element &&
    event.currentTarget.contains(event.target) &&
    !event.target.closest("button")
  ) {
    const selection = event.currentTarget.ownerDocument.getSelection()
    if (
      selection &&
      !selection.isCollapsed &&
      selection.getRangeAt(0).intersectsNode(event.currentTarget)
    ) {
      return
    }
    toggle()
  }
}
