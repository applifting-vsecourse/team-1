import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { notify } from "@/lib/notify"

import type { OrganizerEvent } from "@/features/events/api/events"
import { EventModulesCard } from "@/features/events/components/EventModulesCard"

const { put } = vi.hoisted(() => ({ put: vi.fn() }))
vi.mock("@/lib/api-client", () => ({ api: { put } }))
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
  isFree: false,
  termCount: 0,
  startsOn: null,
  endsOn: null,
  applicationsOpen: false,
  allTermsStarted: false,
  evaluationMode: "AUTOMATIC",
  evaluationModePending: false,
  cancellationStartsOn: null,
  cancellationTerms: null,
  automaticPaymentReminder: false,
  evaluationModeLocked: false,
  hasApplications: false,
  missing: [],
  terms: [],
  modules: { payments: false, documentsLogistics: false, economics: false },
  modulesLocked: false,
} satisfies OrganizerEvent

const renderCard = (event: OrganizerEvent) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <EventModulesCard event={event} />
    </QueryClientProvider>,
  )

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

  it("locks a module that is on once the event has an application, and says why", async () => {
    const user = userEvent.setup()
    renderCard({
      ...base,
      modulesLocked: true,
      modules: { payments: true, documentsLogistics: false, economics: false },
    })

    expect(screen.getByRole("checkbox", { name: "Payments" })).toBeDisabled()
    expect(
      screen.getByText("It can be switched off only while the event has no application."),
    ).toBeInTheDocument()
    expect(
      screen.getByText(/A module that is on can no longer be switched off/),
    ).toBeInTheDocument()
    // Another module can still be switched on.
    await user.click(screen.getByRole("checkbox", { name: "Economics" }))
    expect(screen.getByRole("checkbox", { name: "Economics" })).toBeChecked()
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

  it("shows the free first event as free, with its modules on for good and no reason why", () => {
    renderCard({
      ...base,
      isFree: true,
      modulesLocked: true,
      modules: { payments: true, documentsLogistics: true, economics: true },
    })

    expect(screen.getByText("Free")).toBeInTheDocument()
    expect(screen.getByText(/The first event of an organization is free/)).toBeInTheDocument()
    for (const checkbox of screen.getAllByRole("checkbox")) expect(checkbox).toBeDisabled()
    expect(screen.queryByText(/only while the event has no application/)).not.toBeInTheDocument()
    expect(screen.queryByText(/can no longer be switched off/)).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Save changes" })).not.toBeInTheDocument()
  })

  it("says a later event is paid for by its modules", () => {
    renderCard(base)

    expect(screen.getByText(/You pay per participant/)).toBeInTheDocument()
    expect(screen.queryByText("Free")).not.toBeInTheDocument()
  })
})
