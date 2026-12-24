import { renderHook } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { useOnPragueDayChange } from "@/hooks/useOnPragueDayChange"

describe("useOnPragueDayChange", () => {
  afterEach(() => vi.useRealTimers())

  it("fires once when the Prague day changes, not at UTC midnight", () => {
    // Prague midnight is 22:00 UTC in summer; 21:58:30 UTC is still the 14th there.
    vi.useFakeTimers({ now: new Date("2027-07-14T21:58:30Z") })
    const onChange = vi.fn()
    renderHook(() => useOnPragueDayChange(onChange))

    vi.advanceTimersByTime(60_000)
    expect(onChange).not.toHaveBeenCalled()

    vi.advanceTimersByTime(60_000)
    expect(onChange).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(10 * 60_000)
    expect(onChange).toHaveBeenCalledTimes(1)
  })

  it("catches up on focus after the machine slept over midnight", () => {
    vi.useFakeTimers({ now: new Date("2027-01-14T22:30:00Z") })
    const onChange = vi.fn()
    renderHook(() => useOnPragueDayChange(onChange))

    // Timers do not run while asleep: only the clock jumps.
    vi.setSystemTime(new Date("2027-01-15T07:00:00Z"))
    window.dispatchEvent(new Event("focus"))

    expect(onChange).toHaveBeenCalledTimes(1)
  })
})
