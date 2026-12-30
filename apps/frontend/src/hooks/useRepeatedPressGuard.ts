import { useRef, type MouseEvent } from "react"

const REPEAT_MS = 500
const REPEAT_PX = 16

type OutsidePress = CustomEvent<{ originalEvent: PointerEvent }>

/**
 * A "Back" button can shrink the dialog under the cursor, so the second click of a double click
 * lands on the overlay and would close the dialog with everything typed. Call `remember` from
 * the button's click and pass `onPointerDownOutside` to `DialogContent`: only a repeated press at
 * (nearly) the same spot right after is ignored, a deliberate click elsewhere still closes.
 */
export function useRepeatedPressGuard() {
  const last = useRef<{ x: number; y: number; at: number } | null>(null)
  return {
    remember: (event: MouseEvent) => {
      last.current = { x: event.clientX, y: event.clientY, at: Date.now() }
    },
    onPointerDownOutside: (event: OutsidePress) => {
      const press = event.detail.originalEvent
      const previous = last.current
      if (
        previous &&
        Date.now() - previous.at < REPEAT_MS &&
        Math.hypot(press.clientX - previous.x, press.clientY - previous.y) <= REPEAT_PX
      ) {
        event.preventDefault()
      }
    },
  }
}
