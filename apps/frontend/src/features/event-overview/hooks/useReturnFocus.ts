import { useRef, type RefObject } from "react"

/**
 * A dialog opened from a menu has no trigger of its own for Radix to give the focus back to.
 * The action may remove the menu (a cancelled record), then the focus goes to `fallback`.
 */
export function useReturnFocus(fallback: RefObject<HTMLElement | null>) {
  const target = useRef<HTMLElement | null>(null)
  return {
    remember: (element: HTMLElement) => {
      target.current = element
    },
    restore: () => {
      const element = target.current
      target.current = null
      // After the dialog has unmounted and released its focus trap.
      setTimeout(() => (element?.isConnected ? element : fallback.current)?.focus())
    },
    /**
     * A dialog closes before the data reload, which may remove the control that got the focus back.
     * Once the reload is in, a focus that got lost goes to the control that stands there now.
     */
    settle: (current: () => HTMLElement | null | undefined = () => null) => {
      setTimeout(() => {
        const { activeElement, body } = document
        if (activeElement === body || activeElement === fallback.current) {
          ;(current() ?? fallback.current)?.focus()
        }
      })
    },
  }
}
