import { useSyncExternalStore } from "react"

// Tailwind `lg`: below it the header actions stack and the empty state gives its action to the header.
const DESKTOP_QUERY = "(min-width: 64rem)"

const subscribe = (onChange: () => void) => {
  const query = window.matchMedia?.(DESKTOP_QUERY)
  query?.addEventListener("change", onChange)
  return () => query?.removeEventListener("change", onChange)
}

/** Without `matchMedia` (tests) the layout is the desktop one. */
export function useIsDesktop(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia?.(DESKTOP_QUERY).matches ?? true,
    () => true,
  )
}
