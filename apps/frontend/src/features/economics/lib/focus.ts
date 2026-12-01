/**
 * Puts the focus back after a cost dialog: on the control of the item it was opened for, or on
 * „Add item“ when there is no such item (a new one, or the deleted one).
 */
export function returnFocus(itemId?: string) {
  // Another dialog took over (edit → delete) and keeps the focus.
  if (document.querySelector('[role="dialog"]')) return
  const selectors = [...(itemId ? [`[data-cost-item="${itemId}"]`] : []), "[data-cost-add]"]
  for (const selector of selectors) {
    // An item has a control for each width; the hidden one does not take the focus.
    for (const element of document.querySelectorAll<HTMLElement>(selector)) {
      element.focus()
      if (document.activeElement === element) return
    }
  }
}
