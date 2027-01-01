import type { MouseEvent } from "react"

// Mint while pointed at or while its menu is open, not just for being opened.
export const openingRow =
  "cursor-pointer hover:bg-accent has-aria-expanded:bg-card has-aria-expanded:hover:bg-accent has-[[aria-haspopup=menu][aria-expanded=true]]:bg-accent"
export const amountCell = "px-2 text-right tabular-nums"
// The wash stays while the menu is open.
export const rowButton =
  "size-9 text-muted-foreground hover:bg-wash active:bg-wash data-[state=open]:bg-wash"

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
