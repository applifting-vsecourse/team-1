import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { healthKeys, organizerHealthQueryOptions, type Health } from "@/features/health/api/health"
import { OrganizerHealth } from "@/features/health/components/OrganizerHealth"

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => vi.fn(),
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => (
    <a href={to}>{children}</a>
  ),
}))

const { getHealth } = vi.hoisted(() => ({ getHealth: vi.fn() }))
vi.mock("@/features/health/api/health", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/features/health/api/health")>()
  return {
    ...original,
    organizerHealthQueryOptions: (id: string, viewId: string) => ({
      ...original.organizerHealthQueryOptions(id, viewId),
      queryFn: getHealth,
    }),
  }
})

const health: Health = {
  applicationId: "a1",
  eventName: "Letní kemp Lipno 2027",
  firstName: "Adam",
  lastName: "Dvořák",
  note: "Astma · inhalátor u sebe.",
  noRestriction: false,
  editable: true,
  consentAt: "2026-11-05T13:30:00.000Z",
  pendingRequest: null,
}

function renderHealth(client: QueryClient) {
  return render(
    <QueryClientProvider client={client}>
      <OrganizerHealth
        eventId="e1"
        applicationId="a1"
      />
    </QueryClientProvider>,
  )
}

function setup(value: Health) {
  getHealth.mockResolvedValue(value)
  renderHealth(new QueryClient({ defaultOptions: { queries: { retry: false } } }))
}

describe("OrganizerHealth", () => {
  beforeEach(() => vi.clearAllMocks())

  it("shows the note and when the consent was given", async () => {
    setup(health)
    expect(await screen.findByRole("heading", { name: "Health restriction" })).toBeInTheDocument()
    expect(screen.getByText("Adam Dvořák")).toBeInTheDocument()
    expect(screen.queryByText(health.eventName, { exact: false })).not.toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Go to meals" })).toHaveAttribute(
      "href",
      "/organizer/events/$eventId/meals",
    )
    expect(
      screen.getByText("Astma · inhalátor u sebe.").closest('[class~="print:hidden"]'),
    ).not.toBeNull()
    expect(screen.getByText("Explicit consent given")).toBeInTheDocument()
  })

  it("waits for the audited read before revealing cached data", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    client.setQueryData(organizerHealthQueryOptions("a1", "previous-opening").queryKey, health)
    const reading = Promise.withResolvers<Health>()
    getHealth.mockReturnValue(reading.promise)
    renderHealth(client)

    expect(await screen.findByText("Loading…")).toBeVisible()
    expect(screen.queryByText(health.note!)).not.toBeInTheDocument()

    act(() => reading.reject(new Error("Audit unavailable")))
    expect(await screen.findByText("Audit unavailable")).toBeVisible()
    expect(screen.queryByText(health.note!)).not.toBeInTheDocument()
  })

  it("keeps the unfinished note and consent when the connection returns", async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    getHealth.mockResolvedValue({ ...health, note: null, consentAt: null })
    renderHealth(client)

    const user = userEvent.setup()
    const field = await screen.findByLabelText("Participant's health restriction")
    const consent = screen.getByRole("checkbox", {
      name: /I confirm that I have the applicant’s explicit consent/,
    })
    await user.type(field, "Draft health note")
    await user.click(consent)

    const isInitiallyOnline = onlineManager.isOnline()
    try {
      act(() => onlineManager.setOnline(false))
      await act(async () => {
        onlineManager.setOnline(true)
        await client.invalidateQueries({ queryKey: healthKeys.organizer("a1") })
      })

      expect(screen.getByLabelText("Participant's health restriction")).toHaveValue(
        "Draft health note",
      )
      expect(consent).toBeChecked()
      expect(getHealth).toHaveBeenCalledTimes(1)
    } finally {
      act(() => onlineManager.setOnline(isInitiallyOnline))
    }
  })

  it("links back to the application", async () => {
    setup(health)
    expect(
      await screen.findByRole("link", { name: "Back to application detail" }),
    ).toBeInTheDocument()
  })

  it("tells a confirmed absence of a restriction from an unfilled one (US-150)", async () => {
    setup({ ...health, note: null, consentAt: null, noRestriction: true })
    expect(
      await screen.findByText("The participant confirmed having no health restriction."),
    ).toBeInTheDocument()
  })

  it("says so when nothing was entered", async () => {
    setup({ ...health, note: null, consentAt: null })
    expect(
      await screen.findByText("The applicant has not provided any health restriction yet."),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        "Missing information does not mean the participant has no health restriction.",
      ),
    ).toBeInTheDocument()
  })
})
