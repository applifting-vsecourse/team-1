import { useState } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderHook, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { renderTestRoute } from "@/test/render-test-route"

import type { TermOccupancy } from "@/features/event-overview/api/occupancy"
import { SubstitutesPanel } from "@/features/event-overview/components/SubstitutesPanel/SubstitutesPanel"
import { SubstituteTaken as SubstituteTakenScreen } from "@/features/event-overview/components/SubstituteTaken"
import { useWaitlistOffers } from "@/features/event-overview/components/WaitlistRows/hooks/useWaitlistOffers"
import type { SubstituteTaken } from "@/features/event-overview/lib/substitutes"

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock("@/lib/api-client", () => ({
  api: { get, post },
  apiErrorCode: (error: { code?: string }) => error?.code,
}))
Element.prototype.hasPointerCapture = () => false
Element.prototype.scrollIntoView = vi.fn()

const item = (id: string, firstName: string, position: number) => ({
  applicationId: id,
  number: position,
  firstName,
  lastName: "Test",
  birthDate: "2011-05-04",
  gender: "MALE" as const,
  email: `${id}@example.com`,
  submittedAt: `2027-03-10T09:1${position}:00Z`,
  position,
  priceCzk: 4900,
  isProposed: position === 1,
})
const term = {
  id: "t1",
  name: null,
  startsOn: "2027-07-12",
  endsOn: "2027-07-18",
  confirmed: 52,
  capacity: 53,
  free: 1,
  waitlisted: 0,
  roomCount: 2,
  roomMode: "GENDERED" as const,
  byGender: {
    MALE: { confirmed: 49, capacity: 50, free: 1, waitlisted: 0 },
    FEMALE: { confirmed: 3, capacity: 3, free: 0, waitlisted: 0 },
  },
}
const list = (overrides = {}) => ({
  termId: "t1",
  evaluationMode: "MANUAL",
  roomMode: "GENDERED",
  freeBeds: { FEMALE: 0, MALE: 1 },
  items: [item("a1", "Adam", 1), item("a2", "Petr", 2)],
  ...overrides,
})

const onConfirmed = vi.fn()

function Harness({
  hasWaitlistedParticipants = false,
  occupancy = term,
}: {
  hasWaitlistedParticipants?: boolean
  occupancy?: TermOccupancy
}) {
  const [taken, setTaken] = useState<SubstituteTaken | null>(null)
  return taken ? (
    <SubstituteTakenScreen
      {...taken}
      onRefresh={() => setTaken(null)}
    />
  ) : (
    <SubstitutesPanel
      eventId="e1"
      term={
        hasWaitlistedParticipants
          ? {
              ...term,
              confirmed: 53,
              free: 0,
              byGender: {
                ...term.byGender,
                MALE: { ...term.byGender.MALE, confirmed: 50, free: 0 },
              },
            }
          : occupancy
      }
      onConfirmed={onConfirmed}
      hasWaitlistedParticipants={hasWaitlistedParticipants}
      onTaken={setTaken}
    />
  )
}
function setup(
  data: unknown = list(),
  hasWaitlistedParticipants = false,
  occupancy: TermOccupancy = term,
) {
  get.mockReturnValue({ json: () => Promise.resolve(data) })
  renderTestRoute(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <Harness
        occupancy={occupancy}
        hasWaitlistedParticipants={hasWaitlistedParticipants}
      />
    </QueryClientProvider>,
  )
}
beforeEach(() => vi.clearAllMocks())

it("offers a bed in one group even when the other group is over capacity", async () => {
  const available = list()
  get.mockReturnValue({ json: () => Promise.resolve(available) })
  const overbooked = {
    ...term,
    confirmed: term.capacity,
    free: 0,
    byGender: {
      ...term.byGender,
      FEMALE: { ...term.byGender.FEMALE, confirmed: 4, free: -1 },
    },
  }
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const { result } = renderHook(() => useWaitlistOffers("e1", [overbooked]), {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  })

  await waitFor(() => {
    expect(result.current.get("a1")).toEqual([
      { term: overbooked, list: available, substitute: available.items[0] },
    ])
  })
})

describe("proposed substitute of a freed bed (US-31)", () => {
  it("is shown in the automatic evaluation mode too, for a bed a bigger capacity made", async () => {
    setup(list({ evaluationMode: "AUTOMATIC" }))
    const proposal = await screen.findByRole("region", { name: "A men's bed was freed or added" })
    expect(
      within(proposal).getByText(/Adam Test is the first suitable substitute\./),
    ).toBeInTheDocument()
  })

  it("proposes the first substitute of the bed group with the freed bed", async () => {
    setup()
    const proposal = await screen.findByRole("region", { name: "A men's bed was freed or added" })
    expect(
      within(proposal).getByText(/Adam Test is the first suitable substitute\./),
    ).toBeInTheDocument()
    expect(within(proposal).queryByText(/Petr Test/)).toBeNull()
  })

  it("proposes one substitute per gender and names a shared bed neutrally", async () => {
    setup(
      list({
        freeBeds: { FEMALE: 1, MALE: 1 },
        items: [item("a1", "Adam", 1), { ...item("a3", "Jana", 1), gender: "FEMALE" }],
      }),
    )
    expect(
      await screen.findByRole("region", { name: "A men's bed was freed or added" }),
    ).toBeVisible()
    expect(screen.getByRole("region", { name: "A women's bed was freed or added" })).toBeVisible()
  })

  it("names a shared bed neutrally", async () => {
    setup(list({ roomMode: "SHARED" }))
    expect(await screen.findByRole("region", { name: "A bed was freed or added" })).toBeVisible()
  })

  it("confirms the proposal in one step, without a dialog", async () => {
    post.mockResolvedValue({})
    setup()
    const user = userEvent.setup()
    await user.click(await screen.findByRole("button", { name: "Confirm attendance: Adam Test" }))
    expect(screen.queryByRole("dialog")).toBeNull()
    expect(post).toHaveBeenCalledWith("organizer/events/e1/terms/t1/substitutes/a1/confirm")
    await vi.waitFor(() => expect(onConfirmed).toHaveBeenCalledWith("a1"))
  })

  it("says the bed was taken meanwhile when the proposal is stale", async () => {
    post.mockRejectedValue(Object.assign(new Error("taken"), { code: "BED_ALREADY_TAKEN" }))
    setup()
    const user = userEvent.setup()
    await user.click(await screen.findByRole("button", { name: "Confirm attendance: Adam Test" }))
    expect(
      await screen.findByText("The bed has meanwhile been taken by another organizer."),
    ).toBeInTheDocument()
  })
})

describe("suitable substitutes (US-104)", () => {
  it("lists the substitutes of the free bed in order, with the free beds of the term", async () => {
    setup()
    expect(await screen.findByText(/1 free men's bed/)).toBeInTheDocument()
    const rows = screen.getAllByRole("row").slice(1)
    expect(rows).toHaveLength(2)
    expect(within(rows[0]!).getByText("Adam Test")).toBeInTheDocument()
    expect(within(rows[0]!).getByText("Waitlisted · 1")).toBeInTheDocument()
    expect(within(rows[1]!).getByText("Petr Test")).toBeInTheDocument()
  })

  it("lists men and women in separate cards with their free beds and the sorting", async () => {
    setup(
      list({
        freeBeds: { FEMALE: 1, MALE: 1 },
        items: [item("a1", "Adam", 1), { ...item("a3", "Jana", 1), gender: "FEMALE" }],
      }),
    )
    expect(await screen.findByText("Filling freed beds")).toBeInTheDocument()
    expect(screen.getAllByRole("heading", { name: "Filling freed beds" })).toHaveLength(1)
    const men = await screen.findByRole("region", { name: "Men" })
    const women = screen.getByRole("region", { name: "Women" })
    expect(within(men).getByText(/1 free men's bed/)).toBeInTheDocument()
    expect(within(women).getByText(/1 free women's bed/)).toBeInTheDocument()
    expect(within(men).getByText("Oldest first")).toBeInTheDocument()
    expect(within(men).getAllByText("Adam Test")).not.toHaveLength(0)
    expect(within(men).queryByText("Jana Test")).toBeNull()
    expect(within(women).getAllByText("Jana Test")).not.toHaveLength(0)
  })

  it("shows the chip of a woman with her position", async () => {
    setup(list({ items: [{ ...item("a3", "Jana", 1), gender: "FEMALE" }] }))
    expect(await screen.findAllByText("Waitlisted · 1")).not.toHaveLength(0)
  })

  it("shows the free bed group when nobody can take it", async () => {
    setup(list({ items: [] }))
    expect(
      await screen.findByRole("heading", { name: "No suitable substitutes are waiting" }),
    ).toBeVisible()
    expect(screen.getByText("Men · Occupied: 49 / 50")).toBeVisible()
    expect(screen.queryByText(/Occupied: 52 \/ 53/)).toBeNull()
    expect(screen.getByText(/1 free men's bed/)).toBeVisible()
    expect(screen.getByRole("link", { name: "Show the whole waitlist" })).toHaveAttribute(
      "href",
      "#term-waitlist",
    )
    expect(screen.queryByRole("button", { name: /Confirm/ })).toBeNull()
  })

  it.each(["SHARED", "GENDERED"] as const)("counts team beds in %s occupancy", async (roomMode) => {
    setup(list({ roomMode, items: [] }), false, {
      ...term,
      roomMode,
      confirmed: 50,
      team: 2,
      byGender:
        roomMode === "SHARED"
          ? null
          : { ...term.byGender, MALE: { ...term.byGender.MALE, confirmed: 47, team: 2 } },
    })
    expect(
      await screen.findByText(
        roomMode === "SHARED" ? "Occupied: 52 / 53" : "Men · Occupied: 49 / 50",
      ),
    ).toBeVisible()
  })

  it("shows that capacity is full while applicants remain on the manual waitlist", async () => {
    setup(list({ freeBeds: { MALE: 0, FEMALE: 0 }, items: [] }), true)
    expect(await screen.findByRole("heading", { name: "Capacity is full" })).toBeVisible()
    expect(screen.getByText("Men · Occupied: 50 / 50")).toBeVisible()
    expect(screen.getByText("Women · Occupied: 3 / 3")).toBeVisible()
    expect(screen.queryByRole("button", { name: /Confirm/ })).toBeNull()
  })

  it("does not show a manual empty state in automatic evaluation", async () => {
    setup(list({ evaluationMode: "AUTOMATIC", items: [] }))
    await waitFor(() => expect(get).toHaveBeenCalled())
    expect(screen.queryByText("No suitable substitutes are waiting")).not.toBeInTheDocument()
  })

  it("asks first, then confirms and hands over to the application", async () => {
    post.mockResolvedValue({})
    setup()
    const user = userEvent.setup()
    await user.click(
      (await screen.findAllByRole("button", { name: /Confirm substitute: Petr Test/ }))[0]!,
    )
    const dialog = await screen.findByRole("dialog")
    expect(within(dialog).getByText("Confirm Petr Test?")).toBeInTheDocument()
    expect(
      within(dialog).getByText(/Takes the last free men's bed in .*Amount due:/),
    ).toBeInTheDocument()
    expect(post).not.toHaveBeenCalled()
    await user.click(within(dialog).getByRole("button", { name: "Confirm attendance" }))
    expect(post).toHaveBeenCalledWith("organizer/events/e1/terms/t1/substitutes/a2/confirm")
    await vi.waitFor(() => expect(onConfirmed).toHaveBeenCalledWith("a2"))
  })

  it("says the bed was taken meanwhile and keeps the substitute waiting", async () => {
    post.mockRejectedValue(Object.assign(new Error("taken"), { code: "BED_ALREADY_TAKEN" }))
    setup()
    const user = userEvent.setup()
    await user.click(
      (await screen.findAllByRole("button", { name: /Confirm substitute: Adam Test/ }))[0]!,
    )
    await user.click(await screen.findByRole("button", { name: "Confirm attendance" }))
    expect(
      await screen.findByText("The bed has meanwhile been taken by another organizer."),
    ).toBeInTheDocument()
    expect(screen.getByText("Adam Test stays on the waitlist.")).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Show current substitutes" }))
    expect((await screen.findAllByText("Petr Test")).length).toBeGreaterThan(0)
  })
})
