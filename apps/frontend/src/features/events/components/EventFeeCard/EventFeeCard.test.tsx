import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { i18n } from "@/i18n"
import { notify } from "@/lib/notify"

import { EventFeeCard } from "@/features/events/components/EventFeeCard/EventFeeCard"

const modules = (...keys: string[]) =>
  keys.map((module) => ({
    module,
    priceCzk: { base: 30, payments: 15, documentsLogistics: 15, economics: 20 }[module],
  }))

const unbilled = {
  status: "UNBILLED",
  billedAt: null,
  paidAt: null,
  dueOn: null,
  invoiceNumber: null,
  amounts: null,
  invoiceAvailable: false,
  missingDetails: [],
  bankAccount: "2701234567/2010",
  paymentSpayd: null,
}

function renderCard(fee: object, billing: object = unbilled) {
  vi.spyOn(globalThis, "fetch").mockImplementation(() =>
    Promise.resolve(
      new Response(JSON.stringify({ ...fee, billing }), {
        headers: { "Content-Type": "application/json" },
      }),
    ),
  )
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <EventFeeCard
        eventId="e1"
        organizationId="org-2"
      />
    </QueryClientProvider>,
  )
}

describe("EventFeeCard", () => {
  afterEach(async () => {
    vi.restoreAllMocks()
    await i18n.changeLanguage("en")
  })

  it("shows participants, price per participant, the fee and the enabled modules", async () => {
    renderCard({
      participants: 42,
      pricePerParticipantCzk: 60,
      feeCzk: 2520,
      isFree: false,
      modules: modules("base", "payments", "documentsLogistics"),
    })

    const hint = await screen.findByRole("button", { name: "Participants" })
    expect(
      screen.queryByText("Each participant confirmed for at least one term counts once per event."),
    ).not.toBeInTheDocument()
    await userEvent.click(hint)
    expect(await screen.findByRole("tooltip")).toHaveTextContent(
      "Each participant confirmed for at least one term counts once per event.",
    )
    expect(screen.getByText("42")).toBeInTheDocument()
    expect(screen.getByText(/42 × CZK 60 · excl. VAT/)).toBeInTheDocument()
    expect(screen.getByRole("cell", { name: "Payments" })).toBeInTheDocument()
    expect(screen.queryByRole("cell", { name: "Economics" })).not.toBeInTheDocument()
    expect(screen.queryByText("Free")).not.toBeInTheDocument()
  })

  it("marks the free first event and keeps the price", async () => {
    renderCard({
      participants: 24,
      pricePerParticipantCzk: 80,
      feeCzk: 0,
      isFree: true,
      modules: modules("base", "payments", "documentsLogistics", "economics"),
    })

    expect(await screen.findByText("Free")).toBeInTheDocument()
    expect(screen.getByText("The first event of a new organization is free")).toBeInTheDocument()
    expect(screen.getByText(/CZK 80/, { selector: "dd" })).toBeInTheDocument()
  })

  it("shows the rules of who is counted open, and closes them", async () => {
    renderCard({
      participants: 0,
      pricePerParticipantCzk: 30,
      feeCzk: 0,
      isFree: false,
      modules: modules("base"),
    })

    const trigger = await screen.findByRole("button", { name: "Who is counted" })
    expect(trigger).toHaveAttribute("aria-expanded", "true")
    expect(screen.getByRole("heading", { level: 3, name: "Event fee" })).toBeVisible()
    expect(screen.getByRole("heading", { level: 4, name: "Who you pay for" })).toBeInTheDocument()
    expect(
      screen.getByRole("heading", { level: 4, name: "Who you don’t pay for" }),
    ).toBeInTheDocument()
    expect(screen.getByText(/Later cancellations/)).toBeInTheDocument()
    await userEvent.click(trigger)
    expect(trigger).toHaveAttribute("aria-expanded", "false")
  })

  it("keeps the rules closed on the free first event", async () => {
    renderCard({
      participants: 24,
      pricePerParticipantCzk: 80,
      feeCzk: 0,
      isFree: true,
      modules: modules("base"),
    })

    const trigger = await screen.findByRole("button", { name: "Who is counted" })
    expect(trigger).toHaveAttribute("aria-expanded", "false")
  })

  describe("settlement of the fee", () => {
    const fee = {
      participants: 42,
      pricePerParticipantCzk: 60,
      feeCzk: 2520,
      isFree: false,
      modules: modules("base", "payments"),
    }

    it("marks an unbilled fee neutrally", async () => {
      renderCard(fee)
      expect(await screen.findByText("Not billed")).toBeInTheDocument()
    })

    const billed = {
      ...unbilled,
      status: "BILLED",
      billedAt: "2026-12-31T23:30:00.000Z",
      dueOn: "2027-01-31",
      invoiceNumber: "2027000001",
      amounts: { baseCzk: 2520, vatCzk: 529, totalCzk: 3049 },
      paymentSpayd: "SPD*1.0*AM:3049.00*CC:CZK",
    }

    it("offers payment before the invoice address is complete", async () => {
      renderCard(fee, { ...billed, missingDetails: ["street", "city"] })
      expect(await screen.findByText("Billed 1 Jan 2027")).toBeVisible()
      expect(screen.getByText("31 Jan 2027")).toBeVisible()
      expect(screen.getByText(/CZK 3,049/)).toBeVisible()
      expect(screen.getByText(/Street and number, City/)).toBeVisible()
      expect(screen.getByRole("link", { name: "Organization settings" })).toHaveAttribute(
        "href",
        "/organizer/organization?organizationId=org-2",
      )
      expect(screen.getByRole("button", { name: "Download QR code" })).toBeEnabled()
      expect(screen.queryByRole("button", { name: /Download invoice/ })).toBeNull()
    })

    it("keeps the PDF and removes payment after settlement", async () => {
      renderCard(fee, { ...billed, status: "PAID", invoiceAvailable: true, paymentSpayd: null })
      expect(await screen.findByRole("button", { name: /Download invoice/ })).toBeEnabled()
      expect(screen.queryByRole("button", { name: "Download QR code" })).toBeNull()
    })

    it("downloads the PDF in the selected UI language even when the browser is English", async () => {
      vi.spyOn(navigator, "language", "get").mockReturnValue("en-US")
      const user = userEvent.setup()
      renderCard(fee, { ...billed, invoiceAvailable: true })
      await screen.findByRole("button", { name: /Download invoice/ })
      await i18n.changeLanguage("cs")
      const response = new Response("%PDF-1.7", { headers: { "Content-Type": "application/pdf" } })
      vi.mocked(globalThis.fetch).mockResolvedValueOnce(response)
      const createUrl = vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:invoice")
      const click = vi
        .spyOn(HTMLAnchorElement.prototype, "click")
        .mockImplementation(() => undefined)
      await user.click(await screen.findByRole("button", { name: /Stáhnout fakturu/ }))
      await waitFor(() => expect(click).toHaveBeenCalledOnce())
      const request = vi.mocked(globalThis.fetch).mock.lastCall?.[0]
      if (!(request instanceof Request)) throw new Error("Missing invoice request")
      expect(request.url).toContain("/organizer/events/e1/fee/invoice")
      expect(request.headers.get("Accept-Language")).toBe("cs")
      expect(request.credentials).toBe("include")
      expect(createUrl).toHaveBeenCalledWith(expect.objectContaining({ type: "application/pdf" }))
      expect(click.mock.instances[0]).toHaveProperty("download", "faktura-2027000001.pdf")
    })

    it("reports a failed download and allows retry", async () => {
      const user = userEvent.setup()
      const error = vi.spyOn(notify, "error").mockReturnValue("toast")
      renderCard(fee, { ...billed, invoiceAvailable: true })
      const button = await screen.findByRole("button", { name: /Download invoice/ })
      vi.mocked(globalThis.fetch).mockResolvedValueOnce(new Response(null, { status: 409 }))
      await user.click(button)
      await waitFor(() => expect(error).toHaveBeenCalledWith("Could not download the invoice."))
      expect(button).toBeEnabled()
    })

    it("shows the day it was billed and the stored fee", async () => {
      renderCard(fee, { ...unbilled, status: "BILLED", billedAt: "2026-12-12T10:00:00.000Z" })
      expect(await screen.findByText(/^Billed 12 Dec 2026$/)).toBeInTheDocument()
      expect(screen.getByText("42")).toBeInTheDocument()
    })

    it("shows the day it was paid", async () => {
      renderCard(fee, {
        ...unbilled,
        status: "PAID",
        billedAt: "2026-12-12T10:00:00.000Z",
        paidAt: "2026-12-16T10:00:00.000Z",
      })
      expect(await screen.findByText(/^Paid 16 Dec 2026$/)).toBeInTheDocument()
    })

    it("has no settlement on the free event", async () => {
      renderCard({ ...fee, isFree: true, feeCzk: 0 })
      expect(await screen.findByText("Free")).toBeInTheDocument()
      expect(screen.queryByText("Not billed")).not.toBeInTheDocument()
    })
  })
})
