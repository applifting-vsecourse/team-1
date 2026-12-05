import { useSyncExternalStore } from "react"

const COMPACT_QUERY = "(width < 48rem)"

function subscribe(onChange: () => void) {
  const query = window.matchMedia?.(COMPACT_QUERY)
  query?.addEventListener("change", onChange)
  return () => query?.removeEventListener("change", onChange)
}

const matches = () => window.matchMedia?.(COMPACT_QUERY).matches ?? false

/** True below the width where the program calendar gives way to a list (the same breakpoint as `ProgramCalendar`). */
export function useCompactViewport(): boolean {
  return useSyncExternalStore(subscribe, matches, () => false)
}
