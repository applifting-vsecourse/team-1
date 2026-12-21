import type { MouseEvent } from "react"

/**
 * An application row (a table row on desktop, a card on a phone) widens the mouse target of its
 * detail link. Controls and disclosed details keep their own behaviour, and the detail link stays
 * the keyboard and new-tab path.
 */
export function opensDetail(event: MouseEvent): boolean {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  ) {
    return false
  }
  return !(event.target as HTMLElement).closest(
    "a, button, input, label, [role=checkbox], [data-slot=accordion-content]",
  )
}
