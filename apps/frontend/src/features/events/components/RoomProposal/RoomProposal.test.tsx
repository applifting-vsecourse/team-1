import { useState } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import type {
  AssignmentParticipant,
  RoomProposal as Proposal,
  RoomAssignments,
} from "@/features/events/api/room-assignments"
import { RoomProposal } from "@/features/events/components/RoomProposal/RoomProposal"
import type { RoomDraft } from "@/features/events/lib/room-proposal"

Element.prototype.hasPointerCapture = () => false
Element.prototype.scrollIntoView = vi.fn()

const { get, post, success } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), success: vi.fn() }))
vi.mock("@/lib/api-client", () => ({
  api: { get, post },
  apiErrorCode: (error?: { code: string }) => error?.code,
}))
vi.mock("@/lib/notify", () => ({ notify: { success, error: vi.fn() } }))

const person = (id: string, firstName: string, lastName: string, isIndividual = false) => ({
  applicationTermId: id,
  applicationId: `a-${id}`,
  firstName,
  lastName,
  birthYear: 2011,
  gender: "FEMALE" as const,
  individualAccommodation: isIndividual,
  accommodationRequest: null,
  status: "CONFIRMED" as const,
  wishes: [],
})
const room = (
  id: string,
  name: string,
  beds: number,
  participants: AssignmentParticipant[] = [],
) => ({
  id,
  name,
  capacity: beds,
  extraBeds: 0,
  beds,
  gender: "FEMALE" as const,
  participants,
})
const base = (): RoomAssignments => ({
  eventId: "e1",
  termId: "t1",
  rooms: [room("r1", "Room A", 2), room("r2", "Room B", 2)],
  unassigned: [
    { ...person("p1", "Jana", "Nováková"), alsoInTerms: [] },
    { ...person("p2", "Eva", "Horká"), alsoInTerms: [] },
    { ...person("p3", "Lucie", "Veselá", true), alsoInTerms: [] },
  ],
  warnings: [],
  summary: { violations: 0, acknowledged: 0, confirmedWithoutBed: 3 },
})
const proposal: Proposal = {
  placements: [
    { applicationTermId: "p1", roomId: "r1" },
    { applicationTermId: "p2", roomId: "r1" },
  ],
  unplaced: [{ applicationTermId: "p3", reason: "INDIVIDUAL_ACCOMMODATION" }],
  wishes: [{ applicationTermId: "p1", name: "Nobody Here", matches: [], fulfilled: false }],
}

let data = base()
const term = { eventId: "e1", termId: "t1", startsOn: "2027-07-12", endsOn: "2027-07-18" }

function renderProposal(result: Proposal = proposal) {
  get.mockImplementation(() => ({ json: () => Promise.resolve(data) }))
  post.mockImplementation((url: string) =>
    url.endsWith("/proposal") ? { json: () => Promise.resolve(result) } : Promise.resolve(),
  )
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  function TestProposal() {
    const [draft, setDraft] = useState<RoomDraft | null>(null)
    return (
      <RoomProposal
        term={term}
        view="assignment"
        draft={draft}
        onDraftChange={setDraft}
      >
        {({ action, notices, draftView }) => (
          <>
            {action}
            {notices}
            {draftView ?? <p>Regular assignment</p>}
          </>
        )}
      </RoomProposal>
    )
  }
  render(
    <QueryClientProvider client={client}>
      <TestProposal />
    </QueryClientProvider>,
  )
  return userEvent.setup()
}

describe("room proposal (US-147)", () => {
  beforeEach(() => {
    vi.unstubAllGlobals()
    data = base()
    for (const mock of [get, post, success]) mock.mockReset()
  })

  // An individual room has no gender, but it does not make the rooms shared.
  it("names the gender of the missing beds next to an individual room", async () => {
    data = {
      ...base(),
      rooms: [
        room("r1", "Room A", 2),
        { ...room("r5", "Family", 4), gender: null, individual: true },
      ],
    }
    const original = proposal.unplaced
    proposal.unplaced = [{ applicationTermId: "p2", reason: "NO_FREE_BED" }]
    try {
      const user = renderProposal()
      await user.click(await screen.findByRole("button", { name: "Propose distribution" }))
      expect(
        await screen.findByText("There is no free bed in the women's rooms.", { exact: false }),
      ).toBeInTheDocument()
      expect(screen.queryByText("There is no free bed.", { exact: false })).not.toBeInTheDocument()
    } finally {
      proposal.unplaced = original
    }
  })

  // The proposal never fills individual rooms, so with only those there is nothing to propose.
  it("offers no proposal when the term has only individual rooms", async () => {
    data = {
      ...base(),
      rooms: [{ ...room("r1", "Family", 4), gender: null, individual: true }],
    }
    renderProposal()
    await screen.findByText("Regular assignment")
    expect(screen.queryByRole("button", { name: "Propose distribution" })).not.toBeInTheDocument()
  })

  it("keeps the proposal as an unsaved draft and saves nothing until it is confirmed", async () => {
    const user = renderProposal()
    await user.click(await screen.findByRole("button", { name: "Propose distribution" }))
    expect(await screen.findByText("Unsaved proposal")).toBeInTheDocument()
    expect(screen.getByText("2 new assignments")).toBeInTheDocument()
    expect(screen.getByText("1 unfulfilled wish")).toBeInTheDocument()
    expect(
      screen.getByText("Individual accommodation, handled manually.", { exact: false }),
    ).toBeInTheDocument()
    expect(screen.queryByText("Regular assignment")).not.toBeInTheDocument()
    expect(post).toHaveBeenCalledTimes(1)

    await user.click(screen.getByRole("button", { name: "Save distribution" }))
    const dialog = await screen.findByRole("dialog")
    expect(post).toHaveBeenCalledTimes(1)
    const summary = within(dialog)
    expect(summary.getByText("New assignments")).toBeInTheDocument()
    expect(summary.getByText("Participants: 2")).toBeInTheDocument()
    expect(summary.getByText("Without a bed")).toBeInTheDocument()
    expect(summary.getByText("Participants: 1")).toBeInTheDocument()
    expect(summary.getByText("Unfulfilled wishes")).toBeInTheDocument()
    expect(summary.getByText("Wishes: 1")).toBeInTheDocument()
    await user.click(summary.getByRole("button", { name: "Save distribution" }))
    await waitFor(() =>
      expect(post).toHaveBeenLastCalledWith("organizer/events/e1/terms/t1/room-assignments/bulk", {
        json: { assignments: proposal.placements },
      }),
    )
    await waitFor(() =>
      expect(success).toHaveBeenCalledWith("Distribution saved", expect.any(String)),
    )
    expect(await screen.findByText("Regular assignment")).toBeInTheDocument()
  })

  it("previews a move and saves only the changes when confirmed", async () => {
    data = {
      ...base(),
      unassigned: [],
      rooms: [
        room("r1", "Room A", 2, [{ ...person("p1", "Jana", "Nováková"), isLocked: true }]),
        room("r2", "Room B", 2, [person("p2", "Eva", "Horká")]),
      ],
    }
    const placements = [{ applicationTermId: "p2", previousRoomId: "r2", roomId: "r1" }]
    const user = renderProposal({ placements, unplaced: [], wishes: [] })
    await user.click(await screen.findByRole("button", { name: "Propose distribution" }))
    const repeat = await screen.findByRole("dialog", { name: "Propose distribution?" })
    expect(within(repeat).getByText("Locked: 1", { exact: false })).toBeVisible()
    expect(post).not.toHaveBeenCalled()
    await user.click(within(repeat).getByRole("button", { name: "Propose distribution" }))

    const moves = await screen.findByRole("table", { name: "Moves: 1" })
    expect(within(moves).getByRole("row", { name: "Participant From room To room" })).toBeVisible()
    expect(within(moves).getByRole("row", { name: "Eva Horká Room B Room A" })).toBeVisible()
    expect(screen.getByText("Eva Horká (from Room B)")).toBeVisible()
    expect(screen.getByText("Locked")).toBeVisible()
    expect(screen.queryByRole("button", { name: "Edit assignment: Jana Nováková" })).toBeNull()
    await user.click(screen.getByRole("button", { name: "Save distribution" }))
    const save = await screen.findByRole("dialog", { name: "Save the distribution?" })
    expect(within(save).getByText("Moves")).toBeVisible()
    expect(post).toHaveBeenCalledTimes(1)
    await user.click(within(save).getByRole("button", { name: "Save distribution" }))
    await waitFor(() =>
      expect(post).toHaveBeenLastCalledWith(expect.stringContaining("/bulk"), {
        json: { assignments: placements },
      }),
    )
  })

  it("keeps the draft and asks again when another organizer publishes during editing", async () => {
    const user = renderProposal()
    await user.click(await screen.findByRole("button", { name: "Propose distribution" }))
    const saveButton = { name: "Save distribution" }
    await user.click(await screen.findByRole("button", saveButton))
    const dialog = within(await screen.findByRole("dialog"))
    expect(dialog.queryByRole("alert")).toBeNull()
    post.mockRejectedValueOnce({ code: "ROOM_PROPOSAL_PUBLISHED_CONFIRMATION_REQUIRED" })
    await user.click(dialog.getByRole("button", saveButton))
    expect(await dialog.findByRole("alert")).toHaveTextContent(
      "The distribution is already published",
    )
    expect(post).toHaveBeenLastCalledWith(expect.stringContaining("/bulk"), {
      json: { assignments: proposal.placements },
    })
    await user.click(dialog.getByRole("button", saveButton))
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
    expect(post).toHaveBeenLastCalledWith(expect.stringContaining("/bulk"), {
      json: { assignments: proposal.placements, confirmPublished: true },
    })
  })

  it("warns before saving a move in a published distribution", async () => {
    data = {
      ...base(),
      roomsPublished: true,
      unassigned: [],
      rooms: [room("r1", "Room A", 2), room("r2", "Room B", 2, [person("p2", "Eva", "Horká")])],
    }
    const placements = [{ applicationTermId: "p2", previousRoomId: "r2", roomId: "r1" }]
    const user = renderProposal({ placements, unplaced: [], wishes: [] })
    const proposeButton = { name: "Propose distribution" }
    await user.click(await screen.findByRole("button", proposeButton))
    await user.click(within(await screen.findByRole("dialog")).getByRole("button", proposeButton))
    const saveButton = { name: "Save distribution" }
    await user.click(await screen.findByRole("button", saveButton))
    const saveDialog = within(await screen.findByRole("dialog"))
    expect(saveDialog.getByRole("alert")).toHaveTextContent("The distribution is already published")
    expect(saveDialog.getByText("New assignments: 0 · Moves: 1 · Without a bed: 0")).toBeVisible()
    await user.click(saveDialog.getByRole("button", { name: "Back" }))
    expect(post).toHaveBeenCalledTimes(1)
    await user.click(screen.getByRole("button", saveButton))
    await user.click(within(await screen.findByRole("dialog")).getByRole("button", saveButton))
    await waitFor(() =>
      expect(post).toHaveBeenLastCalledWith(expect.stringContaining("/bulk"), {
        json: { assignments: placements, confirmPublished: true },
      }),
    )
  })

  it.each([false, true])(
    "shows the individual request for an occupied room (mobile: %s)",
    async (isMobile) => {
      vi.stubGlobal("matchMedia", () => ({
        matches: isMobile,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }))
      data.rooms.push(
        room("r3", "Room C", 4, [
          {
            ...person("p4", "Marie", "Kolářová", true),
            accommodationRequest: "A room to myself, please.",
          },
          { ...person("p5", "Martin", "Beneš", true), accommodationRequest: "  " },
        ]),
      )
      const user = renderProposal()
      await user.click(await screen.findByRole("button", { name: "Propose distribution" }))
      await user.click(
        within(await screen.findByRole("dialog", { name: "Propose distribution?" })).getByRole(
          "button",
          { name: "Propose distribution" },
        ),
      )
      const trigger = await screen.findByRole("button", { name: "Individual · Marie Kolářová" })
      expect(trigger).toHaveAttribute("data-size", "sm")
      expect(trigger).toHaveAttribute("data-variant", "accent")
      expect(screen.queryByText("A room to myself, please.")).not.toBeInTheDocument()
      expect(
        screen.queryByRole("button", { name: /Martin Beneš|Lucie Veselá/ }),
      ).not.toBeInTheDocument()
      expect(screen.getAllByText("Individual")).toHaveLength(3)

      if (isMobile) {
        await user.click(trigger)
        const dialog = await screen.findByRole("dialog", {
          name: "Marie Kolářová · individual accommodation",
        })
        expect(within(dialog).getByText("A room to myself, please.")).toBeInTheDocument()
        expect(within(dialog).queryByText(/handled manually/)).not.toBeInTheDocument()
        const close = within(dialog).getByRole("button", { name: "Close" })
        expect(close).toBeVisible()
        await user.click(close)
        await waitFor(() => expect(dialog).not.toBeInTheDocument())
        expect(trigger).toHaveFocus()
      } else {
        await user.hover(trigger)
        const tooltip = await screen.findByRole("tooltip")
        expect(tooltip).toHaveTextContent("A room to myself, please.")
        expect(tooltip).not.toHaveTextContent(/handled manually/)
        await user.keyboard("{Escape}")
        expect(screen.queryByRole("tooltip")).not.toBeInTheDocument()

        act(() => trigger.focus())
        expect(await screen.findByRole("tooltip")).toHaveTextContent("A room to myself, please.")
        const scrollableNote = screen.getByText("A room to myself, please.", { selector: "p" })
        Object.defineProperties(scrollableNote, {
          scrollHeight: { value: 500 },
          clientHeight: { value: 200 },
        })
        await user.keyboard("{PageDown}")
        expect(scrollableNote.scrollTop).toBe(200)
        expect(trigger).toHaveFocus()
        await user.keyboard("{PageUp}")
        expect(scrollableNote.scrollTop).toBe(0)
        await user.keyboard("{Escape}")
        expect(screen.queryByRole("tooltip")).not.toBeInTheDocument()
        expect(trigger).toHaveFocus()
      }
      expect(post).toHaveBeenCalledTimes(1)
    },
  )

  it("shows a request for a participant left without a bed", async () => {
    const participant = data.unassigned.find((person) => person.applicationTermId === "p3")
    if (!participant) throw new Error("Missing participant fixture")
    participant.accommodationRequest = "Please arrange a family room."
    const user = renderProposal()
    await user.click(await screen.findByRole("button", { name: "Propose distribution" }))
    await user.hover(await screen.findByRole("button", { name: "Individual · Lucie Veselá" }))
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Please arrange a family room.")
  })

  it("discards the draft after confirming without saving", async () => {
    const user = renderProposal()
    await user.click(await screen.findByRole("button", { name: "Propose distribution" }))
    await user.click(await screen.findByRole("button", { name: "Discard proposal" }))
    const dialog = await screen.findByRole("dialog")
    await user.click(within(dialog).getByRole("button", { name: "Discard proposal" }))
    expect(await screen.findByRole("button", { name: "Propose distribution" })).toBeInTheDocument()
    expect(post).toHaveBeenCalledTimes(1)
  })

  it("moves a proposed participant to another free bed inside the draft only", async () => {
    const user = renderProposal()
    await user.click(await screen.findByRole("button", { name: "Propose distribution" }))
    await user.click(await screen.findByRole("button", { name: "Edit assignment: Jana Nováková" }))
    const dialog = await screen.findByRole("dialog")
    await user.click(within(dialog).getByRole("radio", { name: "Room B · bed 1" }))
    await user.click(within(dialog).getByRole("button", { name: "Use in proposal" }))
    await user.click(screen.getByRole("button", { name: "Save distribution" }))
    await user.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "Save distribution" }),
    )
    await waitFor(() =>
      expect(post).toHaveBeenLastCalledWith(expect.stringContaining("/bulk"), {
        json: {
          assignments: [
            { applicationTermId: "p1", roomId: "r2" },
            { applicationTermId: "p2", roomId: "r1" },
          ],
        },
      }),
    )
  })

  it("explains that nobody can be proposed when only individual accommodation is left", async () => {
    data = {
      ...base(),
      unassigned: [{ ...person("p3", "Lucie", "Veselá", true), alsoInTerms: [] }],
    }
    renderProposal()
    expect(await screen.findByText("Nobody to assign automatically")).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Propose distribution" })).not.toBeInTheDocument()
  })

  it("shows an error and offers the proposal again when it cannot be created", async () => {
    const user = renderProposal()
    post.mockImplementation(() => ({ json: () => Promise.reject(new Error("boom")) }))
    await user.click(await screen.findByRole("button", { name: "Propose distribution" }))
    expect(await screen.findByText("The proposal could not be created")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Propose distribution" })).toBeEnabled()
  })
})
