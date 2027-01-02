import { afterEach, describe, expect, it, vi } from "vitest"

import { reminderRefetchInterval } from "./reminderDelivery"

describe("payment reminder delivery", () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it("does not refresh before loading or after the last reminder finishes", () => {
    expect(reminderRefetchInterval({ state: { data: undefined, dataUpdatedAt: 0 } })).toBe(false)
    const state = { data: { nextReminderAttemptInMs: null }, dataUpdatedAt: Date.now() }
    expect(reminderRefetchInterval({ state })).toBe(false)
  })

  it("refreshes every five seconds while the queue can send a reminder", () => {
    const state = { data: { nextReminderAttemptInMs: 0 }, dataUpdatedAt: Date.now() }
    expect(reminderRefetchInterval({ state })).toBe(5_000)
  })

  it("waits for the scheduled retry without restarting the delay on a failed refresh", () => {
    vi.useFakeTimers()
    const hour = 60 * 60 * 1_000
    const state = { data: { nextReminderAttemptInMs: 12 * hour }, dataUpdatedAt: Date.now() }
    expect(reminderRefetchInterval({ state })).toBe(12 * hour)
    vi.advanceTimersByTime(11 * hour)
    expect(reminderRefetchInterval({ state })).toBe(hour)
    vi.advanceTimersByTime(hour)
    expect(reminderRefetchInterval({ state })).toBe(5_000)
  })
})
