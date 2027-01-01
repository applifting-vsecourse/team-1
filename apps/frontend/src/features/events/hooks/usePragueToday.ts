import { useSyncExternalStore } from "react"

import { todayIsoInAppZone } from "@/lib/date-input"

const subscribe = (onChange: () => void) => {
  const timer = setInterval(onChange, 1000)
  return () => clearInterval(timer)
}

/** Today in Prague, also for a form that stays open over midnight. */
export function usePragueToday() {
  return useSyncExternalStore(subscribe, () => todayIsoInAppZone())
}
