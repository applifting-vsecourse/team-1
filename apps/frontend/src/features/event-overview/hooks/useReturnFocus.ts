import { useRef } from "react"

/** A dialog opened from a menu has no trigger of its own for Radix to give the focus back to. */
export function useReturnFocus() {
  const target = useRef<HTMLElement | null>(null)
  return {
    remember: (element: HTMLElement) => {
      target.current = element
    },
    restore: () => {
      const element = target.current
      target.current = null
      // After the dialog has unmounted and released its focus trap.
      setTimeout(() => element?.focus())
    },
  }
}
