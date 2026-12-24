import { useEffect, useRef } from "react"

import { todayIsoInAppZone } from "@/lib/date-input"

/**
 * Calls `onChange` when the day in Prague changes while the page stays open, for data the server
 * computes from the current day at load time. Polls on minute boundaries instead of sleeping until
 * midnight: a timer set across a DST change or a sleeping laptop would fire at the wrong time, and
 * focus / visibility catch up right after the wake.
 */
export function useOnPragueDayChange(onChange: () => void | Promise<void>) {
  const latest = useRef(onChange)
  useEffect(() => {
    latest.current = onChange
  })
  useEffect(() => {
    let day = todayIsoInAppZone()
    const check = () => {
      const today = todayIsoInAppZone()
      if (today === day) return
      day = today
      void latest.current()
    }
    let timer: number
    const tick = () => {
      check()
      timer = window.setTimeout(tick, 60_000 - (Date.now() % 60_000))
    }
    timer = window.setTimeout(tick, 60_000 - (Date.now() % 60_000))
    window.addEventListener("focus", check)
    document.addEventListener("visibilitychange", check)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener("focus", check)
      document.removeEventListener("visibilitychange", check)
    }
  }, [])
}
