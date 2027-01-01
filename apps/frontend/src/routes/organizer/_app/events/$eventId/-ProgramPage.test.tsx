import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router"
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, onTestFinished, vi } from "vitest"

import { HOUR_HEIGHT, toMinutes } from "@/features/program/lib/calendar"

import { ProgramPage } from "./-ProgramPage"

vi.stubGlobal(
  "ResizeObserver",
  class {
    observe = vi.fn()
    unobserve = vi.fn()
    disconnect = vi.fn()
  },
)
Element.prototype.hasPointerCapture = () => false
const scrollIntoView = vi.fn()
Element.prototype.scrollIntoView = scrollIntoView

const program = (terms: unknown[]) => ({ eventName: "Letní kemp", terms })
const term = {
  termId: "t1",
  termName: "Letní týden",
  startsOn: "2027-07-12",
  endsOn: "2027-07-14",
  blocks: [
    {
      id: "b1",
      date: "2027-07-13",
      startTime: "10:00",
      endTime: "12:00",
      name: "Dílny",
      place: "Chata A–C",
      description: "Výroba suvenýrů",
    },
  ],
}

function renderPage(
  data: unknown,
  {
    onPost,
    onPut,
    gatePut,
    createdIds = [],
  }: {
    onPost?: (body: unknown) => void
    onPut?: (body: unknown) => void
    // Holds every PUT back until it resolves, so a test can act while a move is still saving.
    gatePut?: Promise<unknown>
    createdIds?: string[]
  } = {},
) {
  const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
    const method = input instanceof Request ? input.method : (init?.method ?? "GET")
    if (method === "PUT" && input instanceof Request && onPut) void input.clone().json().then(onPut)
    if (method === "PUT" && gatePut) await gatePut
    if (method === "POST") {
      if (input instanceof Request && onPost) onPost(await input.clone().json())
      return Promise.resolve(
        Response.json({ id: createdIds.shift() ?? "created-block" }, { status: 201 }),
      )
    }
    return Promise.resolve(
      method === "GET"
        ? new Response(JSON.stringify(data), { headers: { "Content-Type": "application/json" } })
        : new Response(null, { status: 204 }),
    )
  })
  const root = createRootRoute()
  const page = createRoute({
    getParentRoute: () => root,
    path: "/",
    component: () => <ProgramPage eventId="e1" />,
  })
  const router = createRouter({
    routeTree: root.addChildren([page]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  })
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return fetchMock
}

async function mockCalendarLayout() {
  const calendar = await screen.findByRole("region", { name: "Program calendar" })
  const monday = calendar.querySelector<HTMLElement>('[data-program-day="2027-07-12"]')!
  const tuesday = calendar.querySelector<HTMLElement>('[data-program-day="2027-07-13"]')!
  const grid = tuesday.parentElement!
  // jsdom does not resolve CSS grid tracks, scroll positions or pointer hit tests.
  grid.style.gridTemplateRows = grid.style.gridTemplateRows.replaceAll(
    /minmax\(([\d.]+px), auto\)/g,
    "$1",
  )
  const gridTop = 80
  const gridRect = vi.spyOn(grid, "getBoundingClientRect").mockReturnValue(new DOMRect(0, gridTop))
  const elementsFromPoint = vi.fn<() => Element[]>().mockReturnValue([tuesday, grid])
  Object.defineProperty(document, "elementsFromPoint", {
    value: elementsFromPoint,
    configurable: true,
  })
  onTestFinished(() => {
    Reflect.deleteProperty(document, "elementsFromPoint")
  })
  const mouseAt = (time: string, offset = 0) => ({
    pointerId: 1,
    pointerType: "mouse",
    button: 0,
    clientY: gridTop + (toMinutes(time) * HOUR_HEIGHT) / 60 + offset,
  })
  return { calendar, grid, monday, tuesday, gridRect, elementsFromPoint, mouseAt }
}

let isCompact = false
vi.stubGlobal("matchMedia", () => ({
  matches: isCompact,
  addEventListener: vi.fn(),
  removeEventListener: vi.fn(),
}))

afterEach(() => {
  isCompact = false
  vi.restoreAllMocks()
})

describe("ProgramPage", () => {
  it("draws a column per day of the term and the block over its time span", async () => {
    renderPage(program([term]))
    expect(await screen.findByRole("heading", { name: /Tue/ })).toBeInTheDocument()
    expect(
      within(screen.getByRole("region", { name: "Program calendar" })).getAllByRole("heading"),
    ).toHaveLength(3)
    expect(screen.getByText("Dílny")).toBeInTheDocument()
    expect(screen.getByText("10:00–12:00")).toBeInTheDocument()
  })

  it.each([
    { endTime: "10:15", place: "Chata A–C", size: "icon-xs" },
    { endTime: "11:00", place: null, size: "icon-xs" },
    { endTime: "11:00", place: "Chata A–C", size: "icon-xs" },
  ])(
    "sizes controls for a block ending at $endTime with place $place",
    async ({ endTime, place, size }) => {
      renderPage(program([{ ...term, blocks: [{ ...term.blocks[0]!, endTime, place }] }]))
      const calendar = within(await screen.findByRole("region", { name: "Program calendar" }))

      expect(calendar.getByRole("button", { name: "Move block Dílny" })).toHaveAttribute(
        "data-size",
        size,
      )
      expect(calendar.getByRole("button", { name: "Actions for Dílny" })).toHaveAttribute(
        "data-size",
        size,
      )
    },
  )

  it("prefills a reverse drag on its starting day and saves only on submit", async () => {
    const onPost = vi.fn()
    const fetchMock = renderPage(program([term]), { onPost })
    const { calendar, grid, monday, tuesday, elementsFromPoint, mouseAt } =
      await mockCalendarLayout()
    fireEvent.pointerDown(tuesday, mouseAt("12:30"))
    elementsFromPoint.mockReturnValue([monday, grid])
    fireEvent.pointerMove(grid, mouseAt("11:15"))
    expect(within(tuesday).getByText("11:15–12:30")).toBeVisible()
    expect(within(monday).queryByText("11:15–12:30")).not.toBeInTheDocument()
    fireEvent.pointerUp(grid, mouseAt("11:15"))

    const dialog = within(await screen.findByRole("dialog", { name: "Add block" }))
    expect(dialog.getByRole("combobox", { name: /^Day/ })).toHaveTextContent(/^Tue,?\s/)
    expect(dialog.getByLabelText(/^From/)).toHaveValue("11:15")
    expect(dialog.getByLabelText(/^To/)).toHaveValue("12:30")
    const warning = dialog.getByRole("alert")
    expect(
      within(warning).getByText("Overlaps with the block “Dílny” (10:00–12:00)."),
    ).toBeVisible()
    const name = dialog.getByLabelText(/^Block name/)
    expect(name).toHaveFocus()
    await userEvent.type(name, "Workshop")
    expect(
      fetchMock.mock.calls.every(([req]) => !(req instanceof Request) || req.method === "GET"),
    ).toBe(true)
    fireEvent.change(dialog.getByLabelText(/^To/), { target: { value: "1830" } })
    fireEvent.submit(dialog.getByRole("button", { name: "Add block" }).closest("form")!)
    await waitFor(() =>
      expect(onPost).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
          name: "Workshop",
          date: "2027-07-13",
          startTime: "11:15",
          endTime: "18:30",
        }),
      ),
    )
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    expect(within(calendar).queryByText("11:15–12:30")).not.toBeInTheDocument()
  })

  it.each([
    { startTime: "00:00", endTime: "00:30", pointerEnd: "00:30", endOffset: 0 },
    { startTime: "23:00", endTime: "23:45", pointerEnd: "24:00", endOffset: -2 },
  ])(
    "lets the organizer select $startTime–$endTime in an empty program",
    async ({ startTime, endTime, pointerEnd, endOffset }) => {
      renderPage(program([{ ...term, blocks: [] }]))
      const { grid, tuesday, mouseAt } = await mockCalendarLayout()
      fireEvent.pointerDown(tuesday, mouseAt(startTime, 2))
      fireEvent.pointerMove(grid, mouseAt(pointerEnd, endOffset))
      expect(within(tuesday).getByText(`${startTime}–${endTime}`)).toBeVisible()
      fireEvent.pointerUp(grid, mouseAt(pointerEnd, endOffset))

      const dialog = within(await screen.findByRole("dialog", { name: "Add block" }))
      expect(dialog.getByLabelText(/^From/)).toHaveValue(startTime)
      expect(dialog.getByLabelText(/^To/)).toHaveValue(endTime)
    },
  )

  it("opens the prefilled dialog when the calendar scrolls under a stationary pointer", async () => {
    renderPage(program([term]))
    const { grid, tuesday, gridRect, mouseAt } = await mockCalendarLayout()
    fireEvent.pointerDown(tuesday, mouseAt("09:00"))
    fireEvent.pointerMove(grid, mouseAt("09:30"))
    expect(within(tuesday).getByText("09:00–09:30")).toBeVisible()
    gridRect.mockReturnValue(new DOMRect(0, 32)) // Scroll down 60 minutes.
    fireEvent.scroll(document)
    expect(within(tuesday).getByText("09:00–10:30")).toBeVisible()
    fireEvent.pointerUp(grid, mouseAt("09:30"))

    const dialog = within(await screen.findByRole("dialog", { name: "Add block" }))
    const start = dialog.getByRole("textbox", { name: /^From/ })
    const end = dialog.getByRole("textbox", { name: /^To/ })
    expect(start).toHaveValue("09:00")
    expect(end).toHaveValue("10:30")
    fireEvent.change(start, { target: { value: "23:" } })
    expect(end).toHaveValue("10:30")
    expect(dialog.queryByRole("alert")).toBeNull()
    fireEvent.change(start, { target: { value: "8:00" } })
    fireEvent.blur(start)
    expect(start).toHaveValue("08:00")
    fireEvent.change(start, { target: { value: "11:00" } })
    expect(end).toHaveValue("12:00")
  })

  it("keeps the selection over the hour axis and beneath a toast", async () => {
    renderPage(program([term]))
    const { grid, tuesday, elementsFromPoint, mouseAt } = await mockCalendarLayout()
    const hourLabel = within(grid).getByText("09:00")
    const toast = document.createElement("div")

    fireEvent.pointerDown(tuesday, mouseAt("09:00"))
    elementsFromPoint.mockReturnValue([hourLabel, grid])
    fireEvent.pointerMove(grid, mouseAt("09:30"))
    expect(within(tuesday).getByText("09:00–09:30")).toBeVisible()
    elementsFromPoint.mockReturnValue([toast, tuesday, grid])
    fireEvent.pointerMove(grid, mouseAt("10:00"))
    expect(within(tuesday).getByText("09:00–10:00")).toBeVisible()
    fireEvent.pointerUp(grid, mouseAt("10:00"))

    const dialog = within(await screen.findByRole("dialog", { name: "Add block" }))
    expect(dialog.getByLabelText(/^From/)).toHaveValue("09:00")
    expect(dialog.getByLabelText(/^To/)).toHaveValue("10:00")
  })

  it("checks a bare hour for clashes only when the field is left", async () => {
    const morningBlock = { ...term.blocks[0]!, startTime: "07:00", endTime: "08:00" }
    renderPage(program([{ ...term, blocks: [morningBlock] }]))
    const { grid, tuesday, mouseAt } = await mockCalendarLayout()
    fireEvent.pointerDown(tuesday, mouseAt("09:00"))
    fireEvent.pointerUp(grid, mouseAt("10:30"))

    const dialog = within(await screen.findByRole("dialog", { name: "Add block" }))
    const start = dialog.getByLabelText(/^From/)
    fireEvent.change(start, { target: { value: "1" } })
    expect(dialog.queryByRole("alert")).not.toBeInTheDocument()
    fireEvent.change(start, { target: { value: "11:00" } })
    expect(dialog.getByLabelText(/^To/)).toHaveValue("12:00")
    expect(dialog.queryByRole("alert")).not.toBeInTheDocument()

    fireEvent.change(start, { target: { value: "1" } })
    fireEvent.blur(start)
    expect(start).toHaveValue("01:00")
    expect(dialog.getByRole("alert")).toHaveTextContent("Dílny")
  })

  it("ignores clicks and cancels the drag on Escape or release outside the calendar", async () => {
    renderPage(program([term]))
    const { calendar, grid, tuesday, elementsFromPoint, mouseAt } = await mockCalendarLayout()
    const start = mouseAt("09:00")
    const end = mouseAt("10:00")
    const preview = () => calendar.querySelector("[data-program-range]")
    fireEvent.pointerDown(tuesday, start)
    fireEvent.pointerUp(grid, start)
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()

    fireEvent.pointerDown(tuesday, start)
    fireEvent.pointerMove(grid, end)
    expect(preview()).toBeVisible()
    fireEvent.keyDown(window, { key: "Escape" })
    fireEvent.pointerUp(grid, end)
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    expect(preview()).toBeEmptyDOMElement()
    await waitFor(() => expect(preview()).not.toBeInTheDocument())

    fireEvent.pointerDown(tuesday, start)
    fireEvent.pointerMove(grid, end)
    expect(preview()).toBeVisible()
    elementsFromPoint.mockReturnValue([calendar])
    fireEvent.pointerMove(grid, end)
    fireEvent.pointerUp(grid, end)
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    await waitFor(() => expect(preview()).not.toBeInTheDocument())
  })

  // WebKit stops a day column from following the shared time rows when a preview is inserted straight
  // into it. jsdom has no layout, so these tests hold the structure that avoids it.
  const busyDay = {
    ...term,
    blocks: [
      ["08:00", "08:30"],
      ["08:30", "09:15"],
      ["12:00", "13:00"],
    ].map(([startTime, endTime], i) => ({
      ...term.blocks[0]!,
      id: `busy${String(i)}`,
      name: `Block ${String(i)}`,
      startTime,
      endTime,
    })),
  }
  const snapshotDay = (day: HTMLElement) => ({
    children: [...day.children],
    blocks: [...day.querySelectorAll("article")].map((block) => block.getAttribute("style")),
    rows: day.parentElement!.style.gridTemplateRows,
  })

  it.each([
    { where: "after the last block", start: "18:15", end: "22:15" },
    { where: "between blocks", start: "09:30", end: "11:00" },
    { where: "across a block", start: "11:00", end: "14:00" },
  ])("leaves the day as it was while selecting $where", async ({ start, end }) => {
    renderPage(program([busyDay]))
    const { grid, tuesday, mouseAt } = await mockCalendarLayout()
    const before = snapshotDay(tuesday)

    fireEvent.pointerDown(tuesday, mouseAt(start))
    fireEvent.pointerMove(grid, mouseAt(end))
    expect(within(tuesday).getByText(`${start}–${end}`)).toBeVisible()
    expect(snapshotDay(tuesday)).toStrictEqual(before)

    fireEvent.pointerUp(grid, mouseAt(end))
    const dialog = await screen.findByRole("dialog", { name: "Add block" })
    expect(within(tuesday).getByText(`${start}–${end}`)).toBeInTheDocument()
    expect(snapshotDay(tuesday)).toStrictEqual(before)

    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }))
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    expect(snapshotDay(tuesday)).toStrictEqual(before)
  })

  it("leaves the day as it was while previewing a moved block", async () => {
    renderPage(program([busyDay]))
    const handle = await screen.findByRole("button", { name: "Move block Block 2" })
    const day = handle.closest<HTMLElement>("[data-program-day]")!
    const before = snapshotDay(day)
    handle.focus()
    await userEvent.keyboard("[Space]{ArrowDown}")
    expect(day.querySelector("[data-program-preview]")).toBeInTheDocument()
    expect(snapshotDay(day)).toStrictEqual(before)
  })

  it("keeps twenty overlapping blocks readable in aligned, scrollable day columns", async () => {
    const blocks = Array.from({ length: 20 }, (_, i) => ({
      ...term.blocks[0],
      id: String(i),
      name: `Workshop ${String(i)}`,
    }))
    renderPage(program([{ ...term, blocks }]))

    const calendar = await screen.findByRole("region", { name: "Program calendar" })
    const timeline = calendar.firstElementChild as HTMLElement
    const header = timeline.firstElementChild as HTMLElement
    const body = timeline.lastElementChild as HTMLElement
    const columns = "var(--time-column) repeat(3, minmax(120px, 1fr))"
    // The inline style, not the computed one: --time-column comes from a Tailwind class jsdom can't see.
    expect(timeline.style.minWidth).toBe("calc(var(--time-column) + 360px)")
    expect(header.style.gridTemplateColumns).toBe(columns)
    expect(body.style.gridTemplateColumns).toBe(columns)
    expect(
      within(calendar).getAllByRole("button", { name: /Show details of Workshop/ }),
    ).toHaveLength(2)
    const overflow = within(calendar).getByRole("button", { name: /^More blocks: 18/ })
    await userEvent.click(overflow)
    expect(within(screen.getByRole("dialog")).getAllByRole("listitem")).toHaveLength(20)
  })

  it("previews a keyboard move, warns about overlaps and only writes on confirmation", async () => {
    const onPut = vi.fn()
    const fetchMock = renderPage(
      program([
        {
          ...term,
          blocks: [
            ...term.blocks,
            {
              ...term.blocks[0],
              id: "overlap",
              name: "Workshop",
              date: "2027-07-14",
              startTime: "12:00",
              endTime: "13:00",
            },
          ],
        },
      ]),
      { onPut },
    )
    const handle = await screen.findByRole("button", { name: "Move block Dílny" })
    handle.focus()
    await userEvent.keyboard("[Space]{ArrowDown}{ArrowRight}")
    expect(screen.getByText(/Overlap with “Workshop”: 30 minutes/)).toHaveTextContent("10:30–12:30")
    await userEvent.keyboard("{Escape}")
    expect(
      fetchMock.mock.calls.some(([req]) => req instanceof Request && req.method === "PUT"),
    ).toBe(false)
    await userEvent.keyboard("{Enter}{ArrowRight}{ArrowDown}{Enter}")
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(([req]) => req instanceof Request && req.method === "PUT"),
      ).toBe(true),
    )
    await waitFor(() =>
      expect(onPut).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "Dílny",
          date: "2027-07-14",
          startTime: "10:30",
          endTime: "12:30",
          place: "Chata A–C",
          description: "Výroba suvenýrů",
        }),
      ),
    )
  })

  async function moveToWednesday(otherBlocks: typeof term.blocks = []) {
    const data = program([{ ...term, blocks: [...term.blocks, ...otherBlocks] }])
    const put = Promise.withResolvers<void>()
    const fetchMock = renderPage(data, { gatePut: put.promise })
    const handle = await screen.findByRole("button", { name: "Move block Dílny" })
    const moveHandle = () => screen.getByRole("button", { name: "Move block Dílny" })
    const dayOfBlock = () =>
      moveHandle().closest<HTMLElement>("[data-program-day]")?.dataset.programDay
    expect(dayOfBlock()).toBe("2027-07-13")
    handle.focus()
    await userEvent.keyboard("[Space]{ArrowRight}[Space]")
    await waitFor(() => expect(dayOfBlock()).toBe("2027-07-14"))
    expect(fetchMock.mock.lastCall?.[0]).toMatchObject({ method: "PUT" })
    return { data, put, fetchMock, moveHandle, dayOfBlock }
  }

  it.each([
    { result: "succeeds", status: 200 },
    { result: "fails", status: 500 },
  ])(
    "keeps the saved move, focus and day copy count when the refresh $result",
    async ({ status }) => {
      const { data, put, fetchMock, moveHandle, dayOfBlock } = await moveToWednesday()
      if (status === 500) fetchMock.mockResolvedValueOnce(new Response(null, { status }))
      else data.terms = [{ ...term, blocks: [{ ...term.blocks[0]!, date: "2027-07-14" }] }]
      put.resolve()
      await waitFor(() => expect(moveHandle()).toHaveFocus())
      expect(fetchMock.mock.lastCall?.[0]).toMatchObject({ method: "GET" })
      expect(dayOfBlock()).toBe("2027-07-14")
      await userEvent.click(screen.getByRole("button", { name: /^Actions for Wednesday/ }))
      await userEvent.click(screen.getByRole("menuitem", { name: "Copy day" }))
      const dialog = within(await screen.findByRole("dialog", { name: "Copy day program" }))
      expect(dialog.getByText(/· 1 block$/)).toBeVisible()
      expect(dialog.getByRole("button", { name: "Copy" })).toBeEnabled()
    },
  )

  it("locks the moving block and day copy while leaving other blocks accessible", async () => {
    const other = { ...term.blocks[0]!, id: "b2", name: "Workshop" }
    const { data, put } = await moveToWednesday([other])
    expect(screen.getByRole("button", { name: "Show details of Dílny" })).toBeDisabled()
    expect(screen.getByRole("button", { name: "Actions for Dílny" })).toBeDisabled()
    expect(screen.getByRole("button", { name: "Show details of Workshop" })).toBeEnabled()
    expect(screen.getByRole("button", { name: "Actions for Workshop" })).toBeEnabled()
    await userEvent.click(screen.getByRole("button", { name: /^Actions for Wednesday/ }))
    const copyDay = () => screen.getByRole("menuitem", { name: "Copy day" })
    expect(copyDay()).toHaveAttribute("aria-disabled", "true")
    data.terms = [{ ...term, blocks: [other, { ...term.blocks[0]!, date: "2027-07-14" }] }]
    put.resolve()
    await waitFor(() => expect(copyDay()).not.toHaveAttribute("aria-disabled", "true"))
  })

  it("returns a block whose move failed, with the focus", async () => {
    const { put, moveHandle, dayOfBlock } = await moveToWednesday()
    put.reject(new Error("offline"))
    await waitFor(() => expect(moveHandle()).toHaveFocus())
    expect(dayOfBlock()).toBe("2027-07-13")
    expect(screen.getByRole("button", { name: "Actions for Dílny" })).toBeEnabled()
    await userEvent.click(screen.getByRole("button", { name: "Show details of Dílny" }))
    const detail = within(await screen.findByRole("dialog"))
    await userEvent.click(detail.getByRole("button", { name: "Edit" }))
    const editor = within(await screen.findByRole("dialog", { name: "Edit block" }))
    expect(editor.getByRole("combobox", { name: /^Day/ })).toHaveTextContent(/^Tuesday/)
  })

  it("locks the moving block even inside +N until the save finishes", async () => {
    const moved = term.blocks[0]!
    const earlier = ["a", "b"].map((id) => ({
      ...moved,
      id,
      name: id,
      date: "2027-07-14",
      startTime: "09:00",
    }))
    const data = program([
      { ...term, blocks: [moved, ...earlier] },
      { ...term, termId: "t2", blocks: [] },
    ])
    const put = Promise.withResolvers<void>()
    renderPage(data, { gatePut: put.promise })
    const handle = await screen.findByRole("button", { name: "Move block Dílny" })
    handle.focus()
    await userEvent.keyboard("[Space]{ArrowRight}[Space]")
    await userEvent.click(await screen.findByRole("button", { name: /^More blocks: 1 / }))
    const list = within(await screen.findByRole("dialog"))
    expect(list.getByRole("button", { name: /^Dílny/ })).toBeDisabled()
    expect(list.getByRole("button", { name: "Actions for Dílny" })).toBeDisabled()
    expect(list.getByRole("button", { name: "Actions for a" })).toBeEnabled()
    expect(screen.getByRole("button", { name: "Copy program" })).toBeDisabled()
    data.terms = [
      { ...term, blocks: [...earlier, { ...moved, date: "2027-07-14" }] },
      data.terms[1],
    ]
    put.resolve()
    await waitFor(() => expect(list.getByRole("button", { name: /^Dílny/ })).toBeEnabled())
    expect(screen.getByRole("button", { name: "Copy program" })).toBeEnabled()
  })

  it("moves the focus to the +N tile when a keyboard move hides the block behind it", async () => {
    const moved = term.blocks[0]!
    const earlier = ["a", "b"].map((id) => ({
      ...moved,
      id,
      name: id,
      date: "2027-07-14",
      startTime: "09:00",
    }))
    const data = program([{ ...term, blocks: [moved, ...earlier] }])
    renderPage(data)
    const handle = await screen.findByRole("button", { name: "Move block Dílny" })
    handle.focus()
    await userEvent.keyboard("[Space]{ArrowRight}")
    // What the server returns once the move is saved.
    data.terms = [{ ...term, blocks: [{ ...moved, date: "2027-07-14" }, ...earlier] }]
    await userEvent.keyboard("[Space]")

    const overflow = await screen.findByRole("button", { name: /^More blocks: 1 / })
    await waitFor(() => expect(overflow).toHaveFocus())
    expect(overflow).toHaveAttribute("data-highlighted", "true")
    // The day header marks where a copy landed, not where a block was moved.
    const calendar = screen.getByRole("region", { name: "Program calendar" })
    expect(calendar.querySelectorAll('[data-highlighted="true"]')).toHaveLength(1)
  })

  it("drops the copy highlight from its day when the highlighted block is moved to another day", async () => {
    const { id: _id, ...original } = term.blocks[0]!
    const copied = { ...original, id: "created-block", date: "2027-07-13" }
    const target = { ...term, termId: "t2", termName: "Autumn", blocks: [] as unknown[] }
    const data = program([term, target])
    renderPage(data, { onPost: () => (target.blocks = [copied]) })
    await userEvent.click(await screen.findByRole("button", { name: "Actions for Dílny" }))
    await userEvent.click(screen.getByRole("menuitem", { name: "Copy block" }))
    const dialog = within(await screen.findByRole("dialog"))
    await userEvent.click(dialog.getByRole("combobox", { name: "Target term" }))
    await userEvent.click(screen.getByRole("option", { name: /Autumn/ }))
    await userEvent.click(dialog.getByRole("combobox", { name: "Target day" }))
    await userEvent.click(screen.getByRole("option", { name: /Tue/ }))
    await userEvent.click(dialog.getByRole("button", { name: "Copy" }))
    const calendar = await screen.findByRole("region", { name: "Program calendar" })
    const highlighted = () => calendar.querySelectorAll('[data-highlighted="true"]')
    await waitFor(() => expect(highlighted().length).toBeGreaterThan(0))

    const handle = await screen.findByRole("button", { name: "Move block Dílny" })
    handle.focus()
    await userEvent.keyboard("[Space]{ArrowRight}")
    data.terms = [term, { ...target, blocks: [{ ...copied, date: "2027-07-14" }] }]
    await userEvent.keyboard("[Space]")
    await waitFor(() => expect(highlighted()).toHaveLength(0))
  })

  it("keeps the highlight of a block copied while an earlier highlighted block is still being moved", async () => {
    const { id: _id, ...original } = term.blocks[0]!
    const first = { ...original, id: "copy-1", date: "2027-07-13" }
    const other = {
      ...original,
      id: "other",
      name: "Večerka",
      startTime: "18:00",
      endTime: "19:00",
    }
    const second = { ...other, id: "copy-2", date: "2027-07-13" }
    const target = { ...term, termId: "t2", termName: "Autumn", blocks: [other] as unknown[] }
    const data = program([term, target])
    let release!: () => void
    const gatePut = new Promise<void>((resolve) => (release = resolve))
    let posts = 0
    renderPage(data, {
      createdIds: ["copy-1", "copy-2"],
      gatePut,
      onPost: () => (target.blocks = posts++ ? [other, first, second] : [other, first]),
    })
    const copyBlock = async (name: string) => {
      await userEvent.click(await screen.findByRole("button", { name: `Actions for ${name}` }))
      await userEvent.click(screen.getByRole("menuitem", { name: "Copy block" }))
      const dialog = within(await screen.findByRole("dialog"))
      await userEvent.click(dialog.getByRole("combobox", { name: "Target term" }))
      await userEvent.click(screen.getByRole("option", { name: /Autumn/ }))
      await userEvent.click(dialog.getByRole("combobox", { name: "Target day" }))
      await userEvent.click(screen.getByRole("option", { name: /Tue/ }))
      await userEvent.click(dialog.getByRole("button", { name: "Copy" }))
    }
    await copyBlock("Dílny")
    const calendar = await screen.findByRole("region", { name: "Program calendar" })
    await waitFor(() => expect(calendar.querySelector('[data-highlighted="true"]')).not.toBeNull())

    // Move the highlighted copy and, while it saves, copy another block.
    const handle = await screen.findByRole("button", { name: "Move block Dílny" })
    handle.focus()
    await userEvent.keyboard("[Space]{ArrowRight}[Space]")
    await copyBlock("Večerka")
    const highlightedBlock = () =>
      calendar.querySelector('article[data-highlighted="true"]')?.textContent ?? ""
    await waitFor(() => expect(highlightedBlock()).toContain("Večerka"))
    // The saved move of the first copy lands after the second copy was highlighted.
    data.terms = [term, { ...target, blocks: [other, { ...first, date: "2027-07-14" }, second] }]
    release()
    await waitFor(() => expect(highlightedBlock()).not.toBe(""))
    await new Promise((resolve) => setTimeout(resolve, 100))
    expect(highlightedBlock()).toContain("Večerka")
  })

  it("highlights the +N tile of a moved block although an older copy highlight is still active", async () => {
    const { id: _id, ...original } = term.blocks[0]!
    const copied = { ...original, id: "created-block", date: "2027-07-13" }
    const other = {
      ...original,
      id: "other",
      name: "Večerka",
      startTime: "18:00",
      endTime: "19:00",
    }
    const earlier = ["a", "b"].map((id) => ({
      ...other,
      id,
      name: `Block ${id}`,
      date: "2027-07-14",
    }))
    const target = {
      ...term,
      termId: "t2",
      termName: "Autumn",
      blocks: [other, ...earlier] as unknown[],
    }
    const data = program([term, target])
    renderPage(data, { onPost: () => (target.blocks = [other, ...earlier, copied]) })
    await userEvent.click(await screen.findByRole("button", { name: "Actions for Dílny" }))
    await userEvent.click(screen.getByRole("menuitem", { name: "Copy block" }))
    const dialog = within(await screen.findByRole("dialog"))
    await userEvent.click(dialog.getByRole("combobox", { name: "Target term" }))
    await userEvent.click(screen.getByRole("option", { name: /Autumn/ }))
    await userEvent.click(dialog.getByRole("combobox", { name: "Target day" }))
    await userEvent.click(screen.getByRole("option", { name: /Tue/ }))
    await userEvent.click(dialog.getByRole("button", { name: "Copy" }))
    const calendar = await screen.findByRole("region", { name: "Program calendar" })
    await waitFor(() =>
      expect(calendar.querySelector('article[data-highlighted="true"]')).not.toBeNull(),
    )

    const handle = await screen.findByRole("button", { name: "Move block Večerka" })
    handle.focus()
    await userEvent.keyboard("[Space]{ArrowRight}")
    data.terms = [
      term,
      { ...target, blocks: [...earlier, { ...other, date: "2027-07-14" }, copied] },
    ]
    await userEvent.keyboard("[Space]")
    const overflow = await screen.findByRole("button", { name: /^More blocks: 1 / })
    await waitFor(() => expect(overflow).toHaveAttribute("data-highlighted", "true"))
  })

  it("keeps the copy highlight when another block is moved", async () => {
    const { id: _id, ...original } = term.blocks[0]!
    const copied = { ...original, id: "created-block", date: "2027-07-13" }
    const other = {
      ...original,
      id: "other",
      name: "Večerka",
      startTime: "18:00",
      endTime: "19:00",
    }
    const target = { ...term, termId: "t2", termName: "Autumn", blocks: [other] as unknown[] }
    const data = program([term, target])
    renderPage(data, { onPost: () => (target.blocks = [other, copied]) })
    await userEvent.click(await screen.findByRole("button", { name: "Actions for Dílny" }))
    await userEvent.click(screen.getByRole("menuitem", { name: "Copy block" }))
    const dialog = within(await screen.findByRole("dialog"))
    await userEvent.click(dialog.getByRole("combobox", { name: "Target term" }))
    await userEvent.click(screen.getByRole("option", { name: /Autumn/ }))
    await userEvent.click(dialog.getByRole("combobox", { name: "Target day" }))
    await userEvent.click(screen.getByRole("option", { name: /Tue/ }))
    await userEvent.click(dialog.getByRole("button", { name: "Copy" }))
    const calendar = await screen.findByRole("region", { name: "Program calendar" })
    const highlighted = () => calendar.querySelectorAll('[data-highlighted="true"]').length
    await waitFor(() => expect(highlighted()).toBeGreaterThan(0))
    const before = highlighted()

    const handle = await screen.findByRole("button", { name: "Move block Večerka" })
    handle.focus()
    await userEvent.keyboard("[Space]{ArrowRight}")
    data.terms = [term, { ...target, blocks: [{ ...other, date: "2027-07-13" }, copied] }]
    await userEvent.keyboard("[Space]")
    await screen.findByRole("button", { name: "Move block Večerka" })
    expect(highlighted()).toBe(before)
  })

  it("opens all about a block on a click, with edit and delete for the organizer", async () => {
    renderPage(program([term]))
    const tile = await screen.findByRole("button", { name: "Show details of Dílny" })
    expect(tile).toHaveAccessibleDescription("10:00–12:00 · Chata A–C")
    await userEvent.click(tile)
    const dialog = await screen.findByRole("dialog")
    expect(within(dialog).getByText("Výroba suvenýrů")).toBeInTheDocument()
    expect(within(dialog).getByText("Chata A–C")).toBeInTheDocument()
    expect(within(dialog).getByRole("button", { name: "Delete block" })).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole("button", { name: "Edit" }))
    expect(await screen.findByRole("heading", { name: "Edit block" })).toBeInTheDocument()
  })

  it("adds and edits a block through the dialogs in the compact agenda", async () => {
    isCompact = true
    const onPut = vi.fn()
    const onPost = vi.fn()
    renderPage(program([term]), { onPost, onPut })
    const day = await screen.findByRole("combobox", { name: "Day" })
    await userEvent.click(day)
    await userEvent.click(await screen.findByRole("option", { name: /Tuesday/ }))

    expect(screen.queryByRole("button", { name: "Move block Dílny" })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole("button", { name: "Add block" }))
    const add = await screen.findByRole("dialog")
    expect(within(add).getByRole("combobox", { name: /^Day/ })).toHaveTextContent("Tuesday")
    await userEvent.type(within(add).getByLabelText(/^Block name/), "Snídaně")
    await userEvent.click(within(add).getByRole("button", { name: "Add block" }))
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    await waitFor(() =>
      expect(onPost).toHaveBeenCalledWith(
        expect.objectContaining({ name: "Snídaně", date: "2027-07-13" }),
      ),
    )

    await userEvent.click(screen.getByRole("button", { name: /Show details of Dílny/ }))
    await userEvent.click(
      within(await screen.findByRole("dialog")).getByRole("button", { name: "Edit" }),
    )
    const edit = await screen.findByRole("dialog", { name: "Edit block" })
    await userEvent.click(within(edit).getByRole("combobox", { name: /^Day/ }))
    await userEvent.click(await screen.findByRole("option", { name: /Wednesday/ }))
    fireEvent.change(within(edit).getByLabelText(/^From/), { target: { value: "10:30" } })
    await userEvent.click(within(edit).getByRole("button", { name: "Save changes" }))
    await waitFor(() =>
      expect(onPut).toHaveBeenCalledWith(
        expect.objectContaining({ date: "2027-07-14", startTime: "10:30", endTime: "12:00" }),
      ),
    )
  })

  it("warns that a block already exists at the chosen time", async () => {
    renderPage(program([{ ...term, startsOn: "2027-07-13" }]))
    await userEvent.click(await screen.findByRole("button", { name: "Add block" }))
    const dialog = await screen.findByRole("dialog")
    expect(within(dialog).queryByRole("alert")).not.toBeInTheDocument()
    fireEvent.change(within(dialog).getByLabelText(/^From/), { target: { value: "10:00" } })
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(/“Dílny” \(10:00–12:00\)/)
  })

  it("explains an event without terms", async () => {
    renderPage(program([]))
    expect(await screen.findByText(/no terms yet/)).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Go to terms" })).toBeInTheDocument()
  })

  it("says the program of a term is empty", async () => {
    renderPage(program([{ ...term, blocks: [] }]))
    expect(await screen.findByText(/empty so far/)).toBeInTheDocument()
  })

  it("asks for the name and for an end after the start before sending anything", async () => {
    const fetchMock = renderPage(program([term]))
    await userEvent.click(await screen.findByRole("button", { name: "Add block" }))
    const dialog = await screen.findByRole("dialog")
    // The block starts at 09:00 with minutes on 00; moving the start to 11:00 pushes the end along.
    fireEvent.change(within(dialog).getByLabelText(/^From/), { target: { value: "11:00" } })
    const endTime = within(dialog).getByLabelText(/^To/)
    expect(endTime).toHaveValue("12:00")
    fireEvent.change(endTime, { target: { value: "10:00" } })
    await userEvent.click(within(dialog).getByRole("button", { name: "Add block" }))
    expect(await within(dialog).findByText("Enter the block name.")).toBeInTheDocument()
    expect(within(dialog).getByText("The end must be after the start.")).toBeInTheDocument()
    expect(
      fetchMock.mock.calls.some(
        ([input, init]) => (input instanceof Request ? input.method : init?.method) === "POST",
      ),
    ).toBe(false)
  })

  it.each([
    ["Copy block", "Copy block"],
    ["Edit block", "Edit block"],
    ["Delete block", "Delete block?"],
  ])("returns keyboard focus to the block menu after closing %s", async (action, title) => {
    renderPage(program([term]))
    const trigger = await screen.findByRole("button", { name: "Actions for Dílny" })
    trigger.focus()
    await userEvent.keyboard("{Enter}")
    await userEvent.click(screen.getByRole("menuitem", { name: action }))
    expect(await screen.findByRole("dialog", { name: title })).toBeVisible()
    await userEvent.keyboard("{Escape}")
    await waitFor(() => expect(trigger).toHaveFocus())
  })

  it.each([false, true])(
    "copies the original block details and highlights the copy on the target day (compact: %s)",
    async (isCompactViewport) => {
      isCompact = isCompactViewport
      const { id: _id, ...original } = term.blocks[0]!
      const copiedBlock = { ...original, id: "created-block", date: "2027-07-14" }
      const target: typeof term = {
        ...term,
        termId: "t2",
        termName: "Autumn",
        blocks: [],
      }
      const onPost = vi.fn(() => {
        target.blocks = [copiedBlock]
      })
      scrollIntoView.mockClear()
      const requests = renderPage(program([term, target]), { onPost })
      if (isCompactViewport) {
        await userEvent.click(await screen.findByRole("combobox", { name: "Day" }))
        await userEvent.click(screen.getByRole("option", { name: /Tuesday/ }))
      }
      await userEvent.click(await screen.findByRole("button", { name: "Actions for Dílny" }))
      await userEvent.click(screen.getByRole("menuitem", { name: "Copy block" }))
      const dialog = within(await screen.findByRole("dialog"))
      expect(dialog.getByRole("alert")).toHaveTextContent("Dílny")
      await userEvent.click(dialog.getByRole("combobox", { name: "Target term" }))
      await userEvent.click(screen.getByRole("option", { name: /Autumn/ }))
      await userEvent.click(dialog.getByRole("combobox", { name: "Target day" }))
      await userEvent.click(screen.getByRole("option", { name: /Wed/ }))
      expect(dialog.queryByRole("alert")).toBeNull()
      await userEvent.click(dialog.getByRole("button", { name: "Copy" }))
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())

      expect(onPost).toHaveBeenCalledExactlyOnceWith({ ...original, date: copiedBlock.date })
      expect(
        requests.mock.calls.some(
          ([request]) =>
            request instanceof Request &&
            request.method === "POST" &&
            request.url.endsWith("/terms/t2/blocks"),
        ),
      ).toBe(true)
      expect(
        requests.mock.calls.some(
          ([request]) => request instanceof Request && request.method === "PUT",
        ),
      ).toBe(false)
      expect(screen.getByRole("combobox", { name: "Term" })).toHaveTextContent("Autumn")
      const copy = await screen.findByRole("button", { name: /^Show details of Dílny/ })
      if (isCompactViewport) {
        expect(screen.getByRole("combobox", { name: "Day" })).toHaveTextContent("Wednesday")
        expect(copy.closest("li")).toHaveAttribute("data-highlighted", "true")
      } else {
        const card = copy.closest("article")
        expect(card).toHaveAttribute("data-highlighted", "true")
        expect(card?.closest("[data-program-day]")).toHaveAttribute(
          "data-program-day",
          copiedBlock.date,
        )
        expect(scrollIntoView.mock.contexts).toContain(card)
      }
    },
  )

  it("opens the add dialog from the keyboard and closes it after saving", async () => {
    const fetchMock = renderPage(program([term]))
    const add = await screen.findByRole("button", { name: "Add block" })
    add.focus()
    await userEvent.keyboard("{Enter}")
    const dialog = await screen.findByRole("dialog")
    await userEvent.type(within(dialog).getByLabelText(/^Block name/), "Snídaně")
    await userEvent.click(within(dialog).getByRole("button", { name: "Add block" }))
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    })
    const post = fetchMock.mock.calls.find(
      ([input, init]) => (input instanceof Request ? input.method : init?.method) === "POST",
    )
    const request = post?.[0]
    expect(request instanceof Request ? request.url : String(request)).toContain(
      "organizer/events/e1/program/terms/t1/blocks",
    )
  })

  async function copyIntoOverlap({
    shouldFailReload = false,
  }: { shouldFailReload?: boolean } = {}) {
    const block = (id: string, name: string, startTime: string, endTime: string) => ({
      id,
      date: "2027-07-13",
      startTime,
      endTime,
      name,
      place: "Louka",
      description: "",
    })
    const target = { ...term, blocks: [block("x", "Hry", "10:30", "12:00")] }
    const source = {
      termId: "t2",
      termName: "Zdroj",
      startsOn: "2027-07-19",
      endsOn: "2027-07-21",
      blocks: [{ ...block("a", "Dílny", "10:00", "11:00"), date: "2027-07-20" }],
    }
    let blocks = target.blocks
    let isCopied = false
    vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
      const request = input instanceof Request ? input : new Request(String(input), init)
      const json = (body: unknown) =>
        new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json" } })
      if (request.method === "POST") {
        blocks = [...blocks, block("c", "Dílny", "10:00", "11:00")]
        isCopied = true
        return Promise.resolve(
          json({
            copied: 1,
            skipped: 0,
            overlaps: [{ date: "2027-07-13", first: "Dílny", second: "Hry" }],
          }),
        )
      }
      if (request.method === "DELETE") {
        blocks = blocks.filter((item) => item.id !== "x")
        return Promise.resolve(new Response(null, { status: 204 }))
      }
      if (shouldFailReload && isCopied) return Promise.resolve(new Response(null, { status: 500 }))
      return Promise.resolve(json(program([{ ...target, blocks }, source])))
    })
    const root = createRootRoute()
    const page = createRoute({
      getParentRoute: () => root,
      path: "/",
      component: () => <ProgramPage eventId="e1" />,
    })
    render(
      <QueryClientProvider
        client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
      >
        <RouterProvider
          router={createRouter({
            routeTree: root.addChildren([page]),
            history: createMemoryHistory({ initialEntries: ["/"] }),
          })}
        />
      </QueryClientProvider>,
    )

    await userEvent.click(await screen.findByRole("button", { name: "Copy program" }))
    const copyDialog = await screen.findByRole("dialog")
    await userEvent.click(within(copyDialog).getByRole("combobox", { name: "Source term" }))
    await userEvent.click(await screen.findByRole("option", { name: /Zdroj/ }))
    await userEvent.click(within(copyDialog).getByRole("button", { name: "Copy program" }))
    const overlaps = await screen.findByRole("button", { name: "1 time overlap" })
    expect(overlaps).toHaveAttribute("aria-expanded", "false")
    expect(screen.queryByText(/Dílny and Hry on/)).not.toBeInTheDocument()
    await userEvent.click(overlaps)
    expect(await screen.findByText(/Dílny and Hry on .* overlap\./)).toBeInTheDocument()
  }

  it("drops the copy overlap warning once the overlap is resolved", async () => {
    await copyIntoOverlap()
    await userEvent.click(await screen.findByRole("button", { name: "Show details of Hry" }))
    await userEvent.click(await screen.findByRole("button", { name: "Delete block" }))
    const confirm = await screen.findByRole("dialog")
    await userEvent.click(within(confirm).getByRole("button", { name: "Delete block" }))
    await waitFor(() => {
      expect(screen.queryByText(/Dílny and Hry on/)).not.toBeInTheDocument()
    })
    expect(screen.queryByText(/time overlap/)).not.toBeInTheDocument()
  })

  it("keeps the overlaps the copy reported when the program cannot be reloaded after it", async () => {
    await copyIntoOverlap({ shouldFailReload: true })
    expect(screen.getByText(/Dílny and Hry on .* overlap\./)).toBeInTheDocument()
  })

  it("dismisses the copy result with the next action in the program", async () => {
    await copyIntoOverlap()
    expect(screen.getByText("Copied 1 block")).toBeInTheDocument()
    await userEvent.click(await screen.findByRole("button", { name: "Show details of Hry" }))
    expect(screen.queryByText("Copied 1 block")).not.toBeInTheDocument()
    expect(screen.queryByText(/Dílny and Hry on/)).not.toBeInTheDocument()
  })

  it("dismisses the copy result when the organizer adds a block", async () => {
    await copyIntoOverlap()
    await userEvent.click(screen.getByRole("button", { name: "Add block" }))
    expect(screen.queryByText("Copied 1 block")).not.toBeInTheDocument()
  })
})
