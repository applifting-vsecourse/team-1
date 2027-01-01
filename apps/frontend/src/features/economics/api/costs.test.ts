import { afterEach, expect, it, vi } from "vitest"

import { draw, reserveOf } from "@/features/economics/lib/reserve.fixture"
import { summerCamp } from "@/features/economics/lib/scenario.fixture"

import { createExpense, expenseReceiptUrl, readExpenseReceipt, updateExpense } from "./costs"

const expenseWithReceipt = () => ({
  amount: 100,
  date: "2026-12-03",
  description: null,
  receipts: [new File(["receipt"], "receipt.png", { type: "image/png" })],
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
    save: () =>
      updateExpense("event", "item", "expense", { ...expenseWithReceipt(), originalVersion: "v1" }),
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

it("adds transfer time for every file in a batch", async () => {
  vi.useFakeTimers()
  const receipts = ["first", "second"].map(
    (name) => new File([new Uint8Array(1024 * 1024)], name + ".png", { type: "image/png" }),
  )
  // This takes longer than the old fixed timeout or the allowance for just one file.
  const saved = { id: "expense" }
  vi.stubGlobal(
    "fetch",
    () =>
      new Promise<Response>((resolve) => setTimeout(() => resolve(Response.json(saved)), 200_000)),
  )

  const save = updateExpense("event", "item", "expense", {
    ...expenseWithReceipt(),
    originalVersion: "v1",
    receipts,
  })
  await Promise.all([expect(save).resolves.toEqual(saved), vi.advanceTimersByTimeAsync(200_000)])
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

  const download = readExpenseReceipt("event", "expense", "file", new AbortController().signal)
  await Promise.all([
    expect(download.then((blob) => blob.text())).resolves.toBe("receipt"),
    vi.advanceTimersByTimeAsync(20_000),
  ])
})

it("sends new receipts in order and identifies only the attachments to remove", async () => {
  const fetch = vi.fn(async (request: Request) => {
    const body = await request.text()
    expect(body).toContain('"originalVersion":"v1"')
    expect(body).toContain('"removeReceiptIds":["old"]')
    expect(body.match(/name="receipts"/g)).toHaveLength(2)
    expect(body.match(/Content-Type: (?:image|application)\/[^\r\n]+/g)).toEqual([
      "Content-Type: image/png",
      "Content-Type: application/pdf",
    ])
    return Response.json({ id: "expense" })
  })
  vi.stubGlobal("fetch", fetch)
  await updateExpense("event", null, "expense", {
    ...expenseWithReceipt(),
    originalVersion: "v1",
    receipts: [
      new File(["one"], "first.png", { type: "image/png" }),
      new File(["two"], "second.pdf", { type: "application/pdf" }),
    ],
    removeReceiptIds: ["old"],
  })
  expect(fetch).toHaveBeenCalledOnce()
})

it("encodes each identifier of the private receipt URL separately", () => {
  expect(expenseReceiptUrl("e #1", "x/y", "file?1").pathname).toMatch(
    /\/events\/e%20%231\/expenses\/x%2Fy\/receipts\/file%3F1$/,
  )
})

it.each(["bus", null])("retries stale receipt removals on a draw for item %s", async (itemId) => {
  const expense = {
    ...draw("expense", 100, "Repairs", itemId),
    version: "v2",
    receipts: [{ id: "current", fileName: "current.pdf", contentType: "application/pdf" }],
  }
  const writes: unknown[] = []
  vi.stubGlobal("fetch", async (request: Request) => {
    if (request.method === "GET") {
      return Response.json({ ...summerCamp, reserve: reserveOf(1000, [expense]) })
    }
    writes.push(await request.json())
    return writes.length === 1
      ? Response.json({ code: "FORBIDDEN" }, { status: 403 })
      : Response.json({ id: "expense" })
  })

  const input = {
    amount: 150,
    date: expense.date,
    description: "Repairs",
    fromReserve: true,
    originalVersion: "v1",
    originalAmount: 100,
    originalFromReserve: true,
    originalReserveId: "reserve",
    reserveId: "reserve",
    reserveBalance: 1000,
  }
  await updateExpense("event", itemId, "expense", {
    ...input,
    removeReceiptIds: ["old", "current"],
  })
  expect(writes).toEqual([
    { ...input, removeReceiptIds: ["old", "current"] },
    { ...input, removeReceiptIds: ["current"] },
  ])
})
