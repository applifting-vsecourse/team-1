import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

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

function setup(hasConfirmedNone = false, isClosed = false) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <OrganizerHealthForm
        eventId="e1"
        applicationId="a1"
        hasConfirmedNone={hasConfirmedNone}
        isClosed={isClosed}
      />
    </QueryClientProvider>,
  )
}

describe("OrganizerHealthForm (#789)", () => {
  beforeEach(() => {
    saveOrganizerHealth.mockReset().mockResolvedValue({})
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

  it("returns to the application once saved", async () => {
    setup()
    await userEvent.click(screen.getByRole("checkbox", { name: "I have no health restriction" }))
    await userEvent.click(screen.getByRole("checkbox", { name: CONSENT }))
    await userEvent.click(screen.getByRole("button", { name: SAVE }))
    await waitFor(() =>
      expect(navigate).toHaveBeenCalledWith({
        to: "/organizer/events/$eventId/applications/$applicationId",
        params: { eventId: "e1", applicationId: "a1" },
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
