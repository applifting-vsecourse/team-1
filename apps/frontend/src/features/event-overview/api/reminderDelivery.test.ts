import { describe, expect, it } from "vitest"

import { reminderRefetchInterval } from "./reminderDelivery"

describe("payment reminder delivery", () => {
  it("refreshes only while a reminder is pending", () => {
    expect(reminderRefetchInterval({ state: {} })).toBe(false)
    expect(reminderRefetchInterval({ state: { data: { hasPendingReminders: true } } })).toBe(5000)
    expect(reminderRefetchInterval({ state: { data: { hasPendingReminders: false } } })).toBe(false)
  })
})
