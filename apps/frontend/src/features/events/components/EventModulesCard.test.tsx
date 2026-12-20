import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { notify } from "@/lib/notify"

import type { OrganizerEvent } from "@/features/events/api/events"
import { EventModulesCard } from "@/features/events/components/EventModulesCard"

const { get, post, put } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn() }))
vi.mock("@/lib/api-client", () => ({ api: { get, post, put } }))
vi.mock("@/lib/notify", () => ({
  notify: { success: vi.fn(), info: vi.fn(), warning: vi.fn(), error: vi.fn() },
}))

const base = {
  id: "e1",
  organizationId: "o1",
  organizationName: "Kemp Lipno",
  organizationContactEmail: null,
  name: "Jarní víkend",
  description: null,
  location: null,
  contactEmail: null,
  contactPhone: null,
  publishedInCatalog: false,
  photoFileName: null,
  publicToken: "tok",
  createdAt: "2027-01-01T10:00:00.000Z",
  termCount: 0,
  startsOn: null,
  endsOn: null,
  applicationsOpen: false,
  scheduledRegistrationAt: null,
  registrationLaunchedAt: null,
  registrationOverdue: false,
  allTermsStarted: false,
  evaluationMode: "AUTOMATIC",
  evaluationModePending: false,
  cancellationStartsOn: null,
  cancellationTerms: null,
  paymentPeriodDays: 10,
  automaticPaymentReminder: false,
  evaluationModeLocked: false,
  hasApplications: false,
  missing: [],
  terms: [],
  modules: { payments: false, documentsLogistics: false, economics: false },
  modulesLocked: false,
} satisfies OrganizerEvent

const fee = {
  participants: 56,
  pricePerParticipantCzk: 45,
  feeCzk: 2520,
  isFree: false,
  modules: [],
}

const renderCard = (event: OrganizerEvent, currentFee = fee) => {
  get.mockReturnValue({ json: () => Promise.resolve(currentFee) })
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <EventModulesCard event={event} />
    </QueryClientProvider>,
  )
}

afterEach(() => vi.clearAllMocks())

describe("EventModulesCard", () => {
  it("always shows the base switched on and cannot be changed", () => {
    renderCard(base)

    expect(screen.getByRole("checkbox", { name: "Base" })).toBeChecked()
    expect(screen.getByRole("checkbox", { name: "Base" })).toBeDisabled()
    expect(screen.getByText("Always on")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Pricing" })).toHaveAttribute("href", "/pricing")
  })

  it("saves only what was ticked, with a toast", async () => {
    put.mockReturnValue({
      json: () =>
        Promise.resolve({
          ...base,
          modules: { payments: true, documentsLogistics: false, economics: false },
        }),
    })
    const user = userEvent.setup()
    renderCard(base)

    expect(screen.getByRole("button", { name: "Save changes" })).toBeDisabled()
    await user.click(screen.getByRole("checkbox", { name: "Payments" }))
    await user.click(screen.getByRole("button", { name: "Save changes" }))

    await waitFor(() => expect(notify.success).toHaveBeenCalledWith("Event modules saved."))
    expect(put).toHaveBeenCalledWith("organizer/events/e1/modules", {
      json: { payments: true, documentsLogistics: false, economics: false },
    })
  })

  it("discards the ticks without writing", async () => {
    const user = userEvent.setup()
    renderCard(base)

    await user.click(screen.getByRole("checkbox", { name: "Economics" }))
    await user.click(screen.getByRole("button", { name: "Discard changes" }))

    expect(screen.getByRole("checkbox", { name: "Economics" })).not.toBeChecked()
    expect(put).not.toHaveBeenCalled()
  })

  it("shows why a module is locked on hover or activation and keeps it checked", async () => {
    const user = userEvent.setup()
    renderCard({
      ...base,
      hasApplications: true,
      modulesLocked: true,
      modules: { payments: true, documentsLogistics: false, economics: false },
    })

    const payments = screen.getByRole("checkbox", { name: "Payments" })
    const reason = /the event already has an application, so the module cannot be switched off/i
    expect(payments).toHaveAttribute("aria-disabled", "true")
    expect(payments).not.toBeDisabled()
    expect(screen.queryByText(reason)).not.toBeInTheDocument()

    await user.hover(payments)
    expect(await screen.findByRole("tooltip")).toHaveTextContent(reason)
    await user.unhover(payments)
    await user.click(payments)
    expect(screen.getByRole("tooltip")).toHaveTextContent(reason)
    expect(payments).toBeChecked()
    await user.keyboard("{Escape}")
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument()

    await user.tab()
    expect(screen.getByRole("checkbox", { name: "Documents and logistics" })).toHaveFocus()
    await user.tab({ shift: true })
    expect(payments).toHaveFocus()
    expect(screen.getByRole("tooltip")).toHaveTextContent(reason)
    await user.keyboard(" ")
    expect(payments).toBeChecked()
    expect(put).not.toHaveBeenCalled()
  })

  it("explains the lock for the free event without showing the reason permanently", async () => {
    const user = userEvent.setup()
    renderCard(
      {
        ...base,
        modulesLocked: true,
        modules: { payments: true, documentsLogistics: true, economics: true },
      },
      { ...fee, isFree: true, feeCzk: 0 },
    )

    await waitFor(() => expect(get).toHaveBeenCalledTimes(1))
    await user.click(screen.getByRole("checkbox", { name: "Payments" }))
    expect(screen.getByRole("tooltip")).toHaveTextContent(/first event is free with all modules/)
  })

  it("confirms all added modules together, previews the fee, and writes only on confirmation", async () => {
    const user = userEvent.setup()
    const event = {
      ...base,
      hasApplications: true,
      modulesLocked: true,
      modules: { payments: true, documentsLogistics: false, economics: false },
    }
    const allOn = { payments: true, documentsLogistics: true, economics: true }
    put.mockReturnValue({ json: () => Promise.resolve({ ...event, modules: allOn }) })
    const economics = { module: "economics", priceCzk: 20 }
    post
      .mockReturnValueOnce({
        json: () =>
          Promise.resolve({
            current: fee,
            proposed: { ...fee, pricePerParticipantCzk: 65, feeCzk: 3640, modules: [economics] },
          }),
      })
      .mockReturnValueOnce({
        json: () =>
          Promise.resolve({
            current: fee,
            proposed: {
              ...fee,
              pricePerParticipantCzk: 80,
              feeCzk: 4480,
              modules: [{ module: "documentsLogistics", priceCzk: 15 }, economics],
            },
          }),
      })
    renderCard(event)

    await user.click(screen.getByRole("checkbox", { name: "Economics" }))
    const save = screen.getByRole("button", { name: "Save changes" })
    await user.click(save)
    let dialog = screen.getByRole("dialog", { name: "Enable the Economics module?" })
    expect(within(dialog).getByText("The enabled module cannot be switched off.")).toBeVisible()
    expect(await within(dialog).findByText(/45 → CZK 65/)).toBeVisible()
    expect(put).not.toHaveBeenCalled()
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }))
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    expect(put).not.toHaveBeenCalled()

    await user.click(screen.getByRole("checkbox", { name: "Documents and logistics" }))
    await user.click(save)
    dialog = screen.getByRole("dialog", { name: "Enable 2 modules?" })
    expect(within(dialog).getByText("The enabled modules cannot be switched off.")).toBeVisible()
    expect(await within(dialog).findByText(/45 → CZK 80/)).toBeVisible()
    expect(within(dialog).getByText(/2,520 → CZK 4,480/)).toBeVisible()
    expect(post).toHaveBeenLastCalledWith(
      "organizer/events/e1/fee/preview",
      expect.objectContaining({ json: allOn }),
    )
    expect(put).not.toHaveBeenCalled()
    await user.click(within(dialog).getByRole("button", { name: "Enable modules" }))

    await waitFor(() => expect(notify.success).toHaveBeenCalledWith("Event modules saved."))
    expect(put).toHaveBeenCalledExactlyOnceWith("organizer/events/e1/modules", { json: allOn })
  })

  it("offers no buttons when every module is on and locked", () => {
    renderCard({
      ...base,
      modulesLocked: true,
      modules: { payments: true, documentsLogistics: true, economics: true },
    })

    expect(screen.queryByRole("button", { name: "Save changes" })).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Discard changes" })).not.toBeInTheDocument()
  })

  it("keeps a module ticked but unsaved switchable until it is saved", async () => {
    const user = userEvent.setup()
    renderCard({ ...base, modulesLocked: true })

    await user.click(screen.getByRole("checkbox", { name: "Payments" }))
    expect(screen.getByRole("checkbox", { name: "Payments" })).toBeEnabled()
  })
})
