/**
 * Puts the focus back after a cost dialog: on the first of the controls that is still there, or on
 * „Add item“ (a new item, or the deleted one).
 */
export function returnFocus(selectors: string[] = []) {
  // Another dialog took over (edit → delete) and keeps the focus.
  if (document.querySelector('[role="dialog"]')) return
  for (const selector of [...selectors, "[data-cost-add]"]) {
    // A control is there once for each width; the hidden one does not take the focus.
    for (const element of document.querySelectorAll<HTMLElement>(selector)) {
      element.focus()
      if (document.activeElement === element) return
    }
  }
}
