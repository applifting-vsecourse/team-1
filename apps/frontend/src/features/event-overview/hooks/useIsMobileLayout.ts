import { useSyncExternalStore } from "react"

const mobileLayout = () => window.matchMedia?.("(width < 48rem)")
function subscribeToLayout(onChange: () => void) {
  const media = mobileLayout()
  media?.addEventListener("change", onChange)
  return () => media?.removeEventListener("change", onChange)
}
const isMobileLayout = () => mobileLayout()?.matches ?? false

/** Below `md`, where the bar of the selected applications sticks to the bottom under the list. */
export const useIsMobileLayout = () => useSyncExternalStore(subscribeToLayout, isMobileLayout)
