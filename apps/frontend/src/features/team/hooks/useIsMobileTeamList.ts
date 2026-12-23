import { useSyncExternalStore } from "react"

const MOBILE_QUERY = "(width < 48rem)"

const subscribe = (onChange: () => void) => {
  const query = window.matchMedia?.(MOBILE_QUERY)
  query?.addEventListener("change", onChange)
  return () => query?.removeEventListener("change", onChange)
}

/** The list is a table from 768 px up and stacked cards below it. */
export function useIsMobileTeamList(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia?.(MOBILE_QUERY).matches ?? false,
    () => false,
  )
}
