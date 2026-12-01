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
import { afterEach, describe, expect, it, vi } from "vitest"

import { ProgramPage } from "@/features/program/components/ProgramPage"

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
  { onPost, onPut }: { onPost?: (body: unknown) => void; onPut?: (body: unknown) => void } = {},
) {
  const fetchMock = vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
    const method = input instanceof Request ? input.method : (init?.method ?? "GET")
    if (method === "POST" && input instanceof Request && onPost) {
      void input.clone().json().then(onPost)
    }
    if (method === "PUT" && input instanceof Request && onPut) void input.clone().json().then(onPut)
    if (method === "POST") {
      return Promise.resolve(Response.json({ id: "created-block" }, { status: 201 }))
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
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return fetchMock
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
    expect(screen.queryByText("10:00–12:00")).not.toBeInTheDocument()
  })

  it("keeps twenty overlapping blocks readable in aligned, scrollable day columns", async () => {
    const blocks = Array.from({ length: 20 }, (_, i) => ({
      ...term.blocks[0],
      id: String(i),
      name: `Workshop ${String(i)}`,
    }))
    renderPage(program([{ ...term, blocks }]))

    const calendar = await screen.findByRole("region", { name: "Program calendar" })
    const timeline = calendar.firstElementChild
    const columns = "var(--time-column) minmax(150px, 1fr) minmax(3000px, 1fr) minmax(150px, 1fr)"
    expect(timeline).toHaveStyle({ minWidth: "calc(var(--time-column) + 3300px)" })
    expect(timeline?.firstElementChild).toHaveStyle({ gridTemplateColumns: columns })
    expect(timeline?.lastElementChild).toHaveStyle({ gridTemplateColumns: columns })
    expect(
      within(calendar).getAllByRole("button", { name: /Show details of Workshop/ }),
    ).toHaveLength(20)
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

  it("opens all about a block on a click, with edit and delete for the organizer", async () => {
    renderPage(program([term]))
    await userEvent.click(await screen.findByRole("button", { name: "Show details of Dílny" }))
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
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(/Dílny \(10:00–12:00\)/)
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

  it("copies a block into a different term and day using its original details", async () => {
    const onPost = vi.fn()
    const requests = renderPage(
      program([term, { ...term, termId: "t2", termName: "Autumn", blocks: [] }]),
      { onPost },
    )
    await userEvent.click(await screen.findByRole("button", { name: "Actions for Dílny" }))
    await userEvent.click(screen.getByRole("menuitem", { name: "Copy block" }))
    const dialog = within(await screen.findByRole("dialog"))
    expect(dialog.getByRole("alert")).toHaveTextContent("Dílny")
    await userEvent.click(dialog.getByRole("combobox", { name: "Target term" }))
    await userEvent.click(screen.getByRole("option", { name: /Autumn/ }))
    await userEvent.click(dialog.getByRole("combobox", { name: "Target day" }))
    await userEvent.click(screen.getAllByRole("option").at(-1)!)
    expect(dialog.queryByRole("alert")).toBeNull()
    await userEvent.click(dialog.getByRole("button", { name: "Copy" }))
    const { id: _id, ...original } = term.blocks[0]!
    await waitFor(() =>
      expect(onPost).toHaveBeenCalledExactlyOnceWith({ ...original, date: "2027-07-14" }),
    )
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
  })

  it("saves a valid block and closes the dialog", async () => {
    const fetchMock = renderPage(program([term]))
    await userEvent.click(await screen.findByRole("button", { name: "Add block" }))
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
    await userEvent.click(within(copyDialog).getByRole("button", { name: "Copy 1 block" }))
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
