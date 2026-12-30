import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { notify } from "@/lib/notify"

import type { OrganizationEvent } from "@/features/admin-organizations/api/adminOrganizations"
import { OrganizationEventList } from "@/features/admin-organizations/components/OrganizationEventList"

vi.mock("@/lib/notify", () => ({ notify: { success: vi.fn(), error: vi.fn() } }))

const base = {
  firstTermStartsOn: "2027-07-12",
  participants: 42,
  pricePerParticipantCzk: 60,
  feeCzk: 2520,
  isFree: false,
  modules: [{ module: "base" as const, priceCzk: 30 }],
}
const event = (over: Partial<OrganizationEvent>): OrganizationEvent => ({
  eventId: "e1",
  name: "Letní kemp Lipno 2027",
  ...base,
  billing: { status: "UNBILLED", date: null, invoiceNumber: null, totalCzk: null, canBill: true },
  ...over,
})

function renderList(events: OrganizationEvent[]) {
  const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (request) => {
    if (request instanceof Request && request.url.endsWith("/billing/billed")) {
      expect(await request.clone().json()).toEqual({ expectedFeeCzk: 2520 })
    }
    return new Response("{}", { headers: { "Content-Type": "application/json" } })
  })
  render(
    <QueryClientProvider client={new QueryClient()}>
      <OrganizationEventList events={events} />
    </QueryClientProvider>,
  )
  return fetchMock
}

const menuOf = (name: string) =>
  screen.getAllByRole("button", { name: `Actions for the event ${name}` })[0]!

describe("OrganizationEventList billing", () => {
  afterEach(() => vi.restoreAllMocks())

  it("shows each settlement as a label with its day, and the free chip for a free event", () => {
    renderList([
      event({
        eventId: "free",
        name: "Zdarma",
        isFree: true,
        feeCzk: 0,
        billing: null,
      }),
      event({
        eventId: "paid",
        name: "Uhrazená",
        billing: {
          status: "PAID",
          date: "2026-12-16",
          invoiceNumber: "2026000001",
          totalCzk: 3049,
          canBill: false,
        },
      }),
      event({
        eventId: "billed",
        name: "Vyúčtovaná",
        billing: {
          status: "BILLED",
          date: "2026-12-18",
          invoiceNumber: "2026000002",
          totalCzk: 3049,
          canBill: false,
        },
      }),
    ])

    expect(screen.getAllByText("Paid").length).toBeGreaterThan(0)
    expect(screen.getAllByText("Billed").length).toBeGreaterThan(0)
    expect(screen.getAllByText("16 Dec 2026").length).toBeGreaterThan(0)
    expect(screen.getAllByText("18 Dec 2026").length).toBeGreaterThan(0)
    expect(screen.getAllByText("Free").length).toBeGreaterThan(0)
  })

  it("offers only the next step, and nothing once paid or when it cannot be billed yet", async () => {
    renderList([
      event({ eventId: "a", name: "A" }),
      event({
        eventId: "b",
        name: "B",
        billing: {
          status: "BILLED",
          date: "2026-12-18",
          invoiceNumber: "1",
          totalCzk: 1,
          canBill: false,
        },
      }),
      event({
        eventId: "c",
        name: "C",
        billing: {
          status: "PAID",
          date: "2026-12-18",
          invoiceNumber: "1",
          totalCzk: 1,
          canBill: false,
        },
      }),
      event({
        eventId: "d",
        name: "D",
        billing: {
          status: "UNBILLED",
          date: null,
          invoiceNumber: null,
          totalCzk: null,
          canBill: false,
        },
      }),
    ])

    expect(screen.queryByRole("button", { name: /Actions for the event [CD]$/ })).toBeNull()
    await userEvent.click(menuOf("A"))
    expect(await screen.findByRole("menuitem", { name: "Mark as billed" })).toBeInTheDocument()
    expect(screen.queryByRole("menuitem", { name: "Mark as paid" })).toBeNull()
    await userEvent.keyboard("{Escape}")
    await userEvent.click(menuOf("B"))
    expect(await screen.findByRole("menuitem", { name: "Mark as paid" })).toBeInTheDocument()
    expect(screen.queryByRole("menuitem", { name: "Mark as billed" })).toBeNull()
  })

  it("confirms billing with the fee that gets stored, then says so", async () => {
    const fetchMock = renderList([event({})])

    await userEvent.click(menuOf("Letní kemp Lipno 2027"))
    await userEvent.click(await screen.findByRole("menuitem", { name: "Mark as billed" }))
    const dialog = await screen.findByRole("dialog", { name: "Mark the event as billed?" })
    expect(
      within(dialog).getByText(/Fee: .*2,520.* \(42 × .*60.* · excl\. VAT\)/),
    ).toBeInTheDocument()
    expect(
      within(dialog).getByText("This stores the fee and it will not change afterwards."),
    ).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()

    await userEvent.click(within(dialog).getByRole("button", { name: "Mark as billed" }))
    await waitFor(() =>
      expect(notify.success).toHaveBeenCalledWith("The event is marked as billed."),
    )
    const [request] = fetchMock.mock.calls[0]!
    expect((request as Request).url).toContain("admin/events/e1/billing/billed")
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  })

  it("marks as paid after the confirmation", async () => {
    const fetchMock = renderList([
      event({
        billing: {
          status: "BILLED",
          date: "2026-12-18",
          invoiceNumber: "1",
          totalCzk: 1,
          canBill: false,
        },
      }),
    ])

    await userEvent.click(menuOf("Letní kemp Lipno 2027"))
    await userEvent.click(await screen.findByRole("menuitem", { name: "Mark as paid" }))

    expect(fetchMock).not.toHaveBeenCalled()
    await userEvent.click(await screen.findByRole("button", { name: "Mark as paid" }))

    await waitFor(() => expect(notify.success).toHaveBeenCalledWith("The event is marked as paid."))
    expect(screen.queryByRole("dialog")).toBeNull()
    expect((fetchMock.mock.calls[0]![0] as Request).url).toContain("billing/paid")
  })
})
