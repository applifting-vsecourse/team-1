import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import type { TermProgram } from "@/features/program/api/program"

import { CopyProgramDayDialog } from "./CopyProgramDayDialog"

vi.stubGlobal(
  "ResizeObserver",
  class {
    observe = vi.fn()
    unobserve = vi.fn()
    disconnect = vi.fn()
  },
)
Element.prototype.hasPointerCapture = () => false
Element.prototype.scrollIntoView = vi.fn()

const { post } = vi.hoisted(() => ({ post: vi.fn() }))
vi.mock("@/lib/api-client", () => ({ api: { post }, apiErrorCode: () => undefined }))

const startsOn = "2027-07-12"
const end = "2027-07-14"
const sample = { startTime: "09:00", endTime: "10:00", place: null, description: null }
const source: TermProgram = {
  termId: "first",
  termName: "First term",
  startsOn,
  endsOn: end,
  blocks: [
    { ...sample, id: "source", date: startsOn, name: "Workshop" },
    { ...sample, id: "existing", date: "2027-07-13", name: "Breakfast" },
  ],
}
const target: TermProgram = {
  termId: "second",
  termName: "Second term",
  startsOn: "2027-07-19",
  endsOn: "2027-07-20",
  blocks: [],
}

function open(sourceTerm = source) {
  const onCopied = vi.fn()
  render(
    <QueryClientProvider client={new QueryClient()}>
      <CopyProgramDayDialog
        eventId="event"
        source={sourceTerm}
        sourceDate={startsOn}
        terms={[sourceTerm, target]}
        returnFocus={document.createElement("button")}
        onClose={vi.fn()}
        onCopied={onCopied}
      />
    </QueryClientProvider>,
  )
  return { onCopied, dialog: within(screen.getByRole("dialog")) }
}

beforeEach(() => {
  post.mockReset()
  post.mockReturnValue({ json: () => Promise.resolve({ copied: 1, skipped: 0, overlaps: [] }) })
})

describe("CopyProgramDayDialog", () => {
  it("warns about overlap, lets the organizer replace a day in the same term and excludes the source day", async () => {
    const { dialog, onCopied } = open()
    expect(dialog.getByRole("radio", { name: "Add to the existing blocks" })).toBeChecked()
    expect(dialog.getByRole("alert")).toHaveTextContent("1 block overlaps an existing block.")
    await userEvent.click(dialog.getByRole("combobox", { name: "Target day" }))
    expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual([
      "Tue 13 Jul 2027",
      "Wed 14 Jul 2027",
    ])
    await userEvent.keyboard("{Escape}")
    await userEvent.click(dialog.getByRole("radio", { name: "Replace the existing program" }))
    expect(dialog.queryByRole("alert")).not.toBeInTheDocument()
    await userEvent.click(dialog.getByRole("button", { name: "Copy" }))
    expect(post).toHaveBeenCalledWith("organizer/events/event/program/terms/first/copy-day", {
      json: {
        sourceTermId: "first",
        sourceDate: startsOn,
        targetDate: "2027-07-13",
        strategy: "REPLACE",
      },
    })
    await vi.waitFor(() => expect(onCopied).toHaveBeenCalledWith("first", "2027-07-13"))
  })

  it("includes each overlapping pair in the source only once", async () => {
    const { dialog } = open({
      ...source,
      blocks: [...source.blocks, { ...sample, id: "internal", date: startsOn, name: "Briefing" }],
    })
    await userEvent.click(dialog.getByRole("radio", { name: "Replace the existing program" }))
    expect(dialog.getByRole("alert")).toHaveTextContent("1 time overlap")
  })

  it("lets the organizer choose an empty day of another term", async () => {
    const { dialog } = open()
    await userEvent.click(dialog.getByRole("combobox", { name: "Target term" }))
    await userEvent.click(screen.getByRole("option", { name: /Second term/ }))
    await userEvent.click(dialog.getByRole("combobox", { name: "Target day" }))
    await userEvent.click(screen.getByRole("option", { name: "Tue 20 Jul 2027" }))
    expect(dialog.queryByRole("radiogroup")).not.toBeInTheDocument()
    await userEvent.click(dialog.getByRole("button", { name: "Copy" }))
    expect(post).toHaveBeenCalledWith("organizer/events/event/program/terms/second/copy-day", {
      json: {
        sourceTermId: "first",
        sourceDate: startsOn,
        targetDate: "2027-07-20",
        strategy: "ADD",
      },
    })
  })
})
