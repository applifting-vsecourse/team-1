import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import type { ApplicationReturnSearch } from "@/lib/application-detail-link"

import { OrganizerHealthForm } from "@/features/health/components/OrganizerHealthForm"

const { saveOrganizerHealth } = vi.hoisted(() => ({ saveOrganizerHealth: vi.fn() }))
vi.mock("@/features/health/api/health", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/features/health/api/health")>()
  return { ...original, saveOrganizerHealth }
})

const { navigate } = vi.hoisted(() => ({ navigate: vi.fn() }))
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => navigate }))

const CONSENT = /I confirm that I have the applicant’s explicit consent/
const SAVE = "Save for the participant"

function setup(
  hasConfirmedNone = false,
  isClosed = false,
  returnSearch: ApplicationReturnSearch = {},
) {
  const client = new QueryClient()
  const form = (hasStoredConfirmation: boolean) => (
    <QueryClientProvider client={client}>
      <OrganizerHealthForm
        eventId="e1"
        applicationId="a1"
        {...returnSearch}
        hasConfirmedNone={hasStoredConfirmation}
        isClosed={isClosed}
      />
    </QueryClientProvider>
  )
  const { rerender } = render(form(hasConfirmedNone))
  return {
    refreshConfirmation: (hasStoredConfirmation: boolean) => rerender(form(hasStoredConfirmation)),
  }
}

describe("OrganizerHealthForm (#789)", () => {
  beforeEach(() => {
    saveOrganizerHealth.mockReset().mockResolvedValue({})
    navigate.mockClear()
  })

  it("does not save a note until the organizer confirms the applicant's consent", async () => {
    setup()
    await userEvent.type(screen.getByLabelText("Participant's health restriction"), "Asthma")
    expect(screen.getByRole("button", { name: SAVE })).toBeDisabled()
    await userEvent.click(screen.getByRole("checkbox", { name: CONSENT }))
    expect(screen.getByRole("button", { name: SAVE })).toBeEnabled()
    await userEvent.click(screen.getByRole("button", { name: SAVE }))
    await waitFor(() =>
      expect(saveOrganizerHealth).toHaveBeenCalledWith("a1", {
        note: "Asthma",
        noRestriction: false,
        consentConfirmed: true,
      }),
    )
  })

  it("confirms „no restriction“ for the participant, also only with the consent", async () => {
    setup()
    await userEvent.click(screen.getByRole("checkbox", { name: "I have no health restriction" }))
    expect(screen.getByRole("button", { name: SAVE })).toBeDisabled()
    await userEvent.click(screen.getByRole("checkbox", { name: CONSENT }))
    await userEvent.click(screen.getByRole("button", { name: SAVE }))
    await waitFor(() =>
      expect(saveOrganizerHealth).toHaveBeenCalledWith("a1", {
        note: "",
        noRestriction: true,
        consentConfirmed: true,
      }),
    )
  })

  it.each<ApplicationReturnSearch>([
    {},
    { from: "payments" },
    { from: "transport", transportId: "ride-1", listSearch: "?q=Jana&page=2" },
  ])("returns to the application with search %j once saved", async (returnSearch) => {
    setup(false, false, returnSearch)
    await userEvent.click(screen.getByRole("checkbox", { name: "I have no health restriction" }))
    await userEvent.click(screen.getByRole("checkbox", { name: CONSENT }))
    await userEvent.click(screen.getByRole("button", { name: SAVE }))
    await waitFor(() =>
      expect(navigate).toHaveBeenCalledWith({
        to: "/organizer/events/$eventId/applications/$applicationId",
        params: { eventId: "e1", applicationId: "a1" },
        search: returnSearch,
      }),
    )
  })

  it("withdraws a stored confirmation without seeking consent again (#868)", async () => {
    setup(true)
    const checkbox = screen.getByRole("checkbox", { name: "I have no health restriction" })
    const save = screen.getByRole("button", { name: SAVE })
    expect(save).toBeDisabled()
    await userEvent.click(checkbox)
    expect(screen.getByRole("checkbox", { name: CONSENT })).toBeDisabled()
    expect(save).toBeEnabled()
    await userEvent.click(save)
    await waitFor(() =>
      expect(saveOrganizerHealth).toHaveBeenCalledWith("a1", {
        note: "",
        noRestriction: false,
        consentConfirmed: false,
      }),
    )
  })

  it("keeps saving disabled when an untouched form receives a stored confirmation", () => {
    const { refreshConfirmation } = setup()

    refreshConfirmation(true)

    expect(screen.getByRole("button", { name: SAVE })).toBeDisabled()
    expect(screen.getByRole("checkbox", { name: "I have no health restriction" })).toBeChecked()
  })

  it("adopts a stored confirmation after the organizer returns the checkbox to its original value", async () => {
    const { refreshConfirmation } = setup()
    const checkbox = screen.getByRole("checkbox", { name: "I have no health restriction" })
    await userEvent.click(checkbox)
    await userEvent.click(checkbox)

    refreshConfirmation(true)

    expect(screen.getByRole("button", { name: SAVE })).toBeDisabled()
    expect(checkbox).toBeChecked()
  })

  it("still needs consent when replacing the stored confirmation with a note", async () => {
    setup(true)
    await userEvent.click(screen.getByRole("checkbox", { name: "I have no health restriction" }))
    await userEvent.type(screen.getByLabelText("Participant's health restriction"), "Asthma")
    expect(screen.getByRole("checkbox", { name: CONSENT })).toBeEnabled()
    expect(screen.getByRole("button", { name: SAVE })).toBeDisabled()
  })

  it("disables the withdrawal after the last term", () => {
    setup(true, true)
    expect(screen.getByRole("checkbox", { name: "I have no health restriction" })).toBeDisabled()
    expect(screen.getByRole("button", { name: SAVE })).toBeDisabled()
  })

  it("has nothing to save while nothing is entered", () => {
    setup()
    expect(screen.getByRole("button", { name: SAVE })).toBeDisabled()
  })
})
