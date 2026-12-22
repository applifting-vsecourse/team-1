import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { CancellationTermsPage } from "@/features/events/components/CancellationTermsPage"

const event = {
  id: "e1",
  organizationId: "o1",
  organizationName: "Kemp Lipno",
  organizationContactEmail: null,
  name: "Jarní víkend Lipno 2027",
  description: null,
  location: null,
  contactEmail: null,
  contactPhone: null,
  publishedInCatalog: false,
  photoFileName: null,
  publicToken: "tok123",
  createdAt: "2027-01-01T10:00:00.000Z",
  isFree: false,
  termCount: 0,
  startsOn: null,
  endsOn: null,
  applicationsOpen: false,
  allTermsStarted: false,
  evaluationMode: "AUTOMATIC",
  evaluationModePending: false,
  cancellationStartsOn: null,
  cancellationTerms: null as string | null,
  paymentPeriodDays: 10,
  isPaymentDateFixed: false,
  automaticPaymentReminder: false,
  evaluationModeLocked: false,
  modules: { payments: true, documentsLogistics: true, economics: true },
  modulesLocked: false,
  hasApplications: false,
  missing: ["TERM", "ROOM"],
  terms: [],
}

function renderPage(current: typeof event) {
  const json = { headers: { "Content-Type": "application/json" } }
  const saved: unknown[] = []
  let persisted = current
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const request = input as Request
    if (request.method === "PUT") {
      const body = (await request.clone().json()) as { cancellationTerms: string }
      saved.push(body)
      persisted = { ...persisted, ...body }
    }
    return new Response(JSON.stringify(persisted), json)
  })
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <CancellationTermsPage eventId="e1" />
    </QueryClientProvider>,
  )
  return saved
}

describe("CancellationTermsPage", () => {
  afterEach(() => vi.restoreAllMocks())

  it("saves the written terms and keeps them editable", async () => {
    const user = userEvent.setup()
    const saved = renderPage(event)

    await user.type(
      await screen.findByLabelText("Cancellation terms"),
      "Full refund before 30 days.",
    )
    await user.click(screen.getByRole("button", { name: "Save terms" }))

    expect(await screen.findByRole("button", { name: "Save terms" })).toBeEnabled()
    expect(saved).toEqual([{ cancellationTerms: "Full refund before 30 days." }])
    expect(screen.getByLabelText("Cancellation terms")).toHaveValue("Full refund before 30 days.")
    expect(screen.getByRole("button", { name: "Discard changes" })).toBeDisabled()
    expect(screen.queryByText("Cancellation terms preview")).not.toBeInTheDocument()
  })

  it("asks for a text instead of saving an empty one", async () => {
    const user = userEvent.setup()
    const saved = renderPage(event)

    await user.click(await screen.findByRole("button", { name: "Save terms" }))

    expect(screen.getByText("Write the cancellation terms.")).toBeInTheDocument()
    expect(saved).toEqual([])
  })

  it("restores the saved text when discarding changes", async () => {
    const user = userEvent.setup()
    const original = "First line.\nSecond line."
    const saved = renderPage({ ...event, cancellationTerms: original })
    const terms = await screen.findByLabelText("Cancellation terms")

    await user.clear(terms)
    await user.type(terms, "Draft")
    await user.click(screen.getByRole("button", { name: "Discard changes" }))

    expect(terms).toHaveValue(original)
    expect(saved).toEqual([])
  })

  it("shows the limit for an oversized existing policy and saves it once corrected", async () => {
    const user = userEvent.setup()
    const original = "a".repeat(3000)
    const saved = renderPage({ ...event, cancellationTerms: original })
    const terms = await screen.findByLabelText("Cancellation terms")

    expect(terms).toHaveValue(original)
    expect(screen.getByText("Characters: 3000 / 2000")).toBeInTheDocument()
    expect(screen.getByText("Shorten the terms to 2000 characters or fewer.")).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Save terms" }))
    expect(saved).toEqual([])

    await user.clear(terms)
    await user.type(terms, "  Full refund.  ")
    await user.click(screen.getByRole("button", { name: "Save terms" }))

    expect(await screen.findByRole("button", { name: "Save terms" })).toBeEnabled()
    expect(saved).toEqual([{ cancellationTerms: "Full refund." }])
    expect(terms).toHaveValue("Full refund.")
  })
})
