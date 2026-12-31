import { useSyncExternalStore } from "react"

const MOBILE_TERM_LIST_QUERY = "(width < 48rem)"

const subscribeToMobileTermList = (onChange: () => void) => {
  const query = window.matchMedia?.(MOBILE_TERM_LIST_QUERY)
  query?.addEventListener("change", onChange)
  return () => query?.removeEventListener("change", onChange)
}

/** True on a phone, where the terms are a list instead of a table. */
export const useIsMobileTermList = (): boolean =>
  useSyncExternalStore(
    subscribeToMobileTermList,
    () => window.matchMedia?.(MOBILE_TERM_LIST_QUERY).matches ?? false,
    () => false,
  )
