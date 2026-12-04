import { afterEach, expect, it, vi } from "vitest"

import { createExpense, readExpenseReceipt, updateExpense } from "./costs"

const expenseWithReceipt = () => ({
  amount: 100,
  date: "2026-12-03",
  description: null,
  receipt: new File(["receipt"], "receipt.png", { type: "image/png" }),
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it.each([
  {
    method: "POST",
    save: () => createExpense("event", "item", expenseWithReceipt()),
    saved: { id: "expense", forecastChange: 0 },
  },
  {
    method: "PUT",
    save: () => updateExpense("event", "item", "expense", expenseWithReceipt()),
    saved: { id: "expense" },
  },
])("allows a slow receipt upload via $method", async ({ save, saved }) => {
  vi.useFakeTimers()
  const fetch = vi.fn(
    () =>
      new Promise<Response>((resolve) => setTimeout(() => resolve(Response.json(saved)), 20_000)),
  )
  vi.stubGlobal("fetch", fetch)

  await Promise.all([expect(save()).resolves.toEqual(saved), vi.advanceTimersByTimeAsync(20_000)])
  expect(fetch).toHaveBeenCalledTimes(1)
})

it("allows a slow receipt download after the response headers arrive", async () => {
  vi.useFakeTimers()
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      setTimeout(() => {
        controller.enqueue(new TextEncoder().encode("receipt"))
        controller.close()
      }, 20_000)
    },
  })
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(new Response(body, { headers: { "Content-Type": "image/png" } })),
  )

  const download = readExpenseReceipt("event", "expense", new AbortController().signal)
  await Promise.all([
    expect(download.then((blob) => blob.text())).resolves.toBe("receipt"),
    vi.advanceTimersByTimeAsync(20_000),
  ])
})
