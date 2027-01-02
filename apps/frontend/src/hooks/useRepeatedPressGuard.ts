import { useRef, type MouseEvent } from "react"

const REPEAT_MS = 500
const REPEAT_PX = 16

type OutsidePress = CustomEvent<{ originalEvent: PointerEvent }>

/**
 * A button that changes the step moves the dialog under the cursor, so the second click of a double
 * click lands on the overlay and would close the dialog with everything typed, or on a control of
 * the other step and would change it. Call `remember` from the button's click and pass
 * `onPointerDownOutside` and, when the other step has controls to protect, `onClickCapture` to
 * `DialogContent`: only a repeated press at (nearly) the same spot right after is ignored.
 */
export function useRepeatedPressGuard() {
  const last = useRef<{ x: number; y: number; at: number } | null>(null)
  const isRepeated = (press: { clientX: number; clientY: number }) =>
    last.current !== null &&
    Date.now() - last.current.at < REPEAT_MS &&
    Math.hypot(press.clientX - last.current.x, press.clientY - last.current.y) <= REPEAT_PX

  return {
    remember: (event: MouseEvent) => {
      // A press from the keyboard has no position, so nothing can be repeated at it.
      if (event.detail === 0) return
      last.current = { x: event.clientX, y: event.clientY, at: Date.now() }
    },
    onPointerDownOutside: (event: OutsidePress) => {
      if (isRepeated(event.detail.originalEvent)) event.preventDefault()
    },
    onClickCapture: (event: MouseEvent) => {
      if (event.detail === 0 || !isRepeated(event)) return
      // Both are needed: a label acts by default, a checkbox by its click handler.
      event.preventDefault()
      event.stopPropagation()
    },
  }
}
