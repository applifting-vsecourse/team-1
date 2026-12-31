import { useEffect, useState } from "react"
import { flushSync } from "react-dom"

import { todayIsoInAppZone } from "@/lib/date-input"

/**
 * Today in the app's time zone, or undefined while nobody watches it. A view left open moves on at
 * midnight, and a print always starts with the current day.
 */
export function useCurrentDay(isWatching: boolean): string | undefined {
  const [, setPragueDay] = useState(todayIsoInAppZone)
  useEffect(() => {
    if (!isWatching) return
    const updateDay = () => setPragueDay(todayIsoInAppZone())
    // Align with minute boundaries so a report left open expires at Prague midnight.
    let timer: number
    const tick = () => {
      updateDay()
      timer = window.setTimeout(tick, 60_000 - (Date.now() % 60_000))
    }
    const beforePrint = () => flushSync(updateDay)
    tick()
    window.addEventListener("focus", updateDay)
    window.addEventListener("beforeprint", beforePrint)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener("focus", updateDay)
      window.removeEventListener("beforeprint", beforePrint)
    }
  }, [isWatching])
  return isWatching ? todayIsoInAppZone() : undefined
}
