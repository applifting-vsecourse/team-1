import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { formatDate } from "@/lib/date"
import { todayIsoInAppZone } from "@/lib/date-input"
import { formatCzk } from "@/lib/money"
import { notify } from "@/lib/notify"

import type { Income } from "@/features/economics/api/costs"

import { IncomeCard } from "./IncomeCard"

const grant = {
  id: "i1",
  name: "Municipal grant",
  amount: 20_000,
  date: "2026-11-15",
  kind: "OTHER" as const,
  application: null,
}

function renderCard(incomes: Income[] = [grant]) {
  const client = new QueryClient()
  render(
    <QueryClientProvider client={client}>
      <IncomeCard
        eventId="e1"
        navigation={null}
        summary={null}
        incomes={incomes}
        total={incomes.reduce((sum, item) => sum + item.amount, 0)}
      />
    </QueryClientProvider>,
  )
}

/** Every request with its body, read while it is being sent. */
const respond = (response: Response) => {
  const requests: { method: string; path: string; body: unknown }[] = []
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const request = input as Request
    const text = await request.text()
    requests.push({
      method: request.method,
      path: new URL(request.url).pathname,
      body: text ? (JSON.parse(text) as unknown) : null,
    })
    return response.clone()
  })
  return requests
}

const sent = async (requests: ReturnType<typeof respond>) => {
  await waitFor(() => expect(requests).toHaveLength(1))
  return requests[0]
}

afterEach(() => vi.restoreAllMocks())

describe("IncomeCard", () => {
  it("adds an income dated today and says so", async () => {
    const user = userEvent.setup()
    const requests = respond(Response.json({ id: "i2" }))
    const success = vi.spyOn(notify, "success")
    renderCard()

    await user.click(screen.getByRole("button", { name: "Add income item" }))
    await user.type(screen.getByLabelText("Name *"), "  Sponsor ")
    await user.type(screen.getByLabelText("Amount (CZK) *"), "20000")
    await user.click(screen.getByRole("button", { name: "Add income item" }))

    expect(await sent(requests)).toEqual({
      method: "POST",
      path: expect.stringMatching(/organizer\/events\/e1\/incomes$/) as string,
      body: { name: "Sponsor", amount: 20_000, date: todayIsoInAppZone() },
    })
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    expect(success).toHaveBeenCalledWith("Income item added")
    expect(screen.getByRole("button", { name: "Add income item" })).toHaveFocus()
  })

  it.each([
    ["0", "Enter the amount in whole crowns, more than 0."],
    ["-5", "Enter the amount in whole crowns, more than 0."],
    ["100000001", /at most/],
  ])("sends nothing without a name and with the amount %s", async (value, message) => {
    const user = userEvent.setup()
    const requests = respond(Response.json({ id: "i2" }))
    renderCard()

    await user.click(screen.getByRole("button", { name: "Add income item" }))
    await user.type(screen.getByLabelText("Amount (CZK) *"), value)
    await user.clear(screen.getByLabelText("Date *"))
    await user.click(screen.getByRole("button", { name: "Add income item" }))

    expect(await screen.findByText("Enter a name.")).toBeInTheDocument()
    expect(screen.getByText(message)).toBeInTheDocument()
    expect(screen.getByText(/^Enter the date/)).toBeInTheDocument()
    expect(requests).toHaveLength(0)
  })

  it("saves a change of a prefilled income", async () => {
    const user = userEvent.setup()
    const requests = respond(Response.json({ id: "i1" }))
    renderCard()

    await user.click(screen.getByRole("button", { name: "Edit income item: Municipal grant" }))
    expect(screen.getByLabelText("Name *")).toHaveValue("Municipal grant")
    const field = screen.getByLabelText("Amount (CZK) *")
    await user.clear(field)
    await user.type(field, "15000")
    await user.click(screen.getByRole("button", { name: "Save" }))

    expect(await sent(requests)).toMatchObject({
      method: "PUT",
      path: expect.stringMatching(/incomes\/i1$/) as string,
      body: { name: "Municipal grant", amount: 15_000, date: "2026-11-15" },
    })
  })

  it("deletes only after the confirmation, also from the edit dialog", async () => {
    const user = userEvent.setup()
    const requests = respond(new Response(null, { status: 204 }))
    renderCard()

    await user.click(screen.getByRole("button", { name: "Delete income item: Municipal grant" }))
    expect(screen.getByRole("dialog")).toHaveTextContent("The income item Municipal grant")
    await user.click(screen.getByRole("button", { name: "Cancel" }))
    expect(requests).toHaveLength(0)

    await user.click(screen.getByRole("button", { name: "Edit income item: Municipal grant" }))
    await user.click(screen.getByRole("button", { name: "Delete income item" }))
    await user.click(screen.getByRole("button", { name: "Delete" }))

    expect(await sent(requests)).toMatchObject({ method: "DELETE" })
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
  })

  it("keeps the dialog open with the reason when the server refuses", async () => {
    const user = userEvent.setup()
    respond(Response.json({ code: "INCOME_ITEM_CANCELLATION_FEE" }, { status: 409 }))
    renderCard()

    await user.click(screen.getByRole("button", { name: "Delete income item: Municipal grant" }))
    await user.click(screen.getByRole("button", { name: "Delete" }))

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "A cancellation fee can be edited or deleted only in the application detail.",
    )
  })

  it("lists the incomes with their total and leaves a cancellation fee without actions", () => {
    renderCard([grant, { ...grant, id: "i2", name: "Fees", kind: "CANCELLATION_FEE" }])
    const rows = screen.getAllByRole("row").slice(1)
    expect(rows[0]).toHaveTextContent(formatDate(grant.date))
    expect(rows[0]).toHaveTextContent(
      `Municipal grant${formatDate(grant.date)}${formatCzk(20_000).replaceAll("\u00a0", " ")}`,
    )
    expect(rows[1]).toHaveTextContent("Cancellation fees")
    expect(screen.getByText("Total other income").parentElement).toHaveTextContent(
      formatCzk(40_000).replaceAll("\u00a0", " "),
    )
    expect(
      screen.getByRole("button", { name: "Edit income item: Municipal grant" }),
    ).toBeInTheDocument()
    expect(screen.getAllByRole("button", { name: /^Edit income item/ })).toHaveLength(1)
  })

  it("offers the first income also on an event without costs, without a total", () => {
    renderCard([])
    expect(screen.getByRole("heading", { name: "No other income yet" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Add income item" })).toBeInTheDocument()
    expect(screen.queryByText("Total other income")).not.toBeInTheDocument()
    expect(screen.queryByText(/^Other income \d/)).not.toBeInTheDocument()
  })
})
