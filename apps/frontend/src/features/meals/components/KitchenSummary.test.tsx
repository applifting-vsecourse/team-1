import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"
import type { SheetData } from "write-excel-file/browser"

import { spreadsheetDate, spreadsheetDateTime } from "@/lib/spreadsheet-date"

import {
  kitchenSummaryQueryOptions,
  type KitchenTerm,
  type TermMealBounds,
} from "@/features/meals/api/meals"
import { KitchenSummary } from "@/features/meals/components/KitchenSummary"

const { writeXlsxFile, toFile } = vi.hoisted(() => {
  const toFile = vi.fn().mockResolvedValue(undefined)
  const writeXlsxFile = vi
    .fn<(sheets: { sheet: string; data: SheetData }[]) => { toFile: typeof toFile }>()
    .mockReturnValue({ toFile })
  return { writeXlsxFile, toFile }
})
vi.mock("write-excel-file/browser", () => ({ default: writeXlsxFile }))
const { notifyError } = vi.hoisted(() => ({ notifyError: vi.fn() }))
vi.mock("@/lib/notify", () => ({ notify: { success: vi.fn(), error: notifyError } }))
const posts: { url: string; body: unknown }[] = []

const terms: KitchenTerm[] = [
  {
    termId: "t1",
    snapshotProof: "summary-one",
    name: "Summer week",
    startsOn: "2027-07-12",
    endsOn: "2027-07-19",
    total: 10,
    confirmedParticipants: 9,
    meals: [
      { id: "breakfast", name: null, time: "08:00" },
      { id: "lunch", name: null, time: "12:00" },
      { id: "dinner", name: null, time: "18:00" },
    ],
    dailyMeals: [
      {
        date: "2027-07-12",
        counts: { breakfast: 0, lunch: 9, dinner: 9 },
        combinations: [
          { optionIds: [], counts: { breakfast: 0, lunch: 5, dinner: 5 } },
          { optionIds: ["veg"], counts: { breakfast: 0, lunch: 3, dinner: 3 } },
          { optionIds: ["veg", "gf"], counts: { breakfast: 0, lunch: 1, dinner: 1 } },
        ],
      },
      {
        date: "2027-07-13",
        counts: { breakfast: 9, lunch: 10, dinner: 10 },
        combinations: [
          { optionIds: [], counts: { breakfast: 6, lunch: 6, dinner: 6 } },
          { optionIds: ["veg"], counts: { breakfast: 3, lunch: 3, dinner: 3 } },
          { optionIds: ["gf"], counts: { breakfast: 0, lunch: 1, dinner: 1 } },
        ],
      },
    ],
    regular: 6,
    options: [
      { id: "veg", name: "Vegetarian", count: 3 },
      { id: "gf", name: "Gluten-free", count: 2 },
    ],
    allergies: [
      {
        applicationId: "a1",
        firstName: "Adam",
        lastName: "Dvořák",
        email: "test@example.com",
        phone: null,
        allergies: "Peanuts",
      },
      {
        applicationId: "a2",
        firstName: "Jana",
        lastName: "Nováková",
        email: "test@example.com",
        phone: null,
        allergies: "Milk protein",
      },
    ],
    specialRequests: [
      {
        applicationId: "a1",
        firstName: "Adam",
        lastName: "Dvořák",
        email: "test@example.com",
        phone: null,
        specialRequest: "Early dinner",
      },
    ],
    stays: [
      {
        applicationId: "a1",
        firstName: "Adam",
        lastName: "Dvořák",
        email: "test@example.com",
        phone: null,
        lateArrival: "2027-07-13T10:30",
        earlyDeparture: "2027-07-18T16:00",
      },
      {
        applicationId: "a3",
        firstName: "Petr",
        lastName: "Svoboda",
        email: "test@example.com",
        phone: null,
        lateArrival: null,
        earlyDeparture: "2027-07-17T15:00",
      },
    ],
  },
  {
    termId: "t2",
    snapshotProof: "summary-two",
    name: null,
    startsOn: "2027-08-02",
    endsOn: "2027-08-09",
    total: 1,
    meals: [
      { id: "breakfast", name: null, time: "08:00" },
      { id: "lunch", name: null, time: "12:00" },
      { id: "dinner", name: null, time: "18:00" },
    ],
    dailyMeals: [
      {
        date: "2027-08-02",
        counts: { breakfast: 0, lunch: 1, dinner: 1 },
        combinations: [{ optionIds: [], counts: { breakfast: 0, lunch: 1, dinner: 1 } }],
      },
    ],
    regular: 1,
    options: [
      { id: "veg", name: "Vegetarian", count: 0 },
      { id: "gf", name: "Gluten-free", count: 0 },
    ],
    allergies: [],
    specialRequests: [],
    stays: [],
  },
]

function renderPage(
  data: KitchenTerm[] = terms,
  beforeRecord?: Promise<void>,
  {
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } }),
    beforeRead,
  }: { client?: QueryClient; beforeRead?: Promise<void> } = {},
) {
  // A response body can be read once, and a term switch requests the summary again.
  posts.length = 0
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const request = input as Request
    if (request.method === "POST") {
      posts.push({ url: request.url, body: JSON.parse(await request.clone().text()) as unknown })
      await beforeRecord
      return new Response(null, { status: 204 })
    }
    if (new URL(request.url).pathname.endsWith("/participants")) {
      return Response.json({ rows: [], counts: { all: 0, missing: 0, none: 0, restricted: 0 } })
    }
    await beforeRead
    return new Response(JSON.stringify(data), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    })
  })
  const root = createRootRoute()
  const page = createRoute({
    getParentRoute: () => root,
    path: "/",
    component: () => (
      <KitchenSummary
        eventId="e1"
        eventName="Summer camp"
      />
    ),
  })
  const router = createRouter({
    routeTree: root.addChildren([page]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  })
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
}

/** A table row with exactly these cells. */
function expectRow(...cells: string[]) {
  const rows = screen.getAllByRole("row").filter(
    (row) =>
      within(row)
        .queryAllByRole("cell")
        .map((cell) => cell.textContent)
        .join("|") === cells.join("|"),
  )
  expect(rows).toHaveLength(1)
}

async function showByCategory() {
  const user = userEvent.setup()
  await user.click(await screen.findByRole("combobox", { name: "Grouping" }))
  await user.click(await screen.findByRole("option", { name: "By category" }))
}

afterEach(() => vi.restoreAllMocks())

describe("KitchenSummary", () => {
  // F6: the view is a segment in the toolbar row with the actions, the term a prefixed select below it.
  // The grouping of the summary is a prefixed select next to the term.
  it("starts with the merged table per participant, as drawn", async () => {
    renderPage()
    const views = await screen.findByRole("radiogroup", { name: "View" })
    expect(within(views).getByRole("radio", { name: "Kitchen summary" })).toBeChecked()
    expect(
      within(views)
        .getAllByRole("radio")
        .map((radio) => radio.textContent),
    ).toEqual(["Kitchen summary", "Meals and times", "Edit meal preferences"])
    expect(await screen.findByRole("combobox", { name: "Grouping" })).toHaveTextContent(
      "By participant",
    )
    // The overlapping counts are gone: the kitchen sees the combinations only.
    expect(screen.queryByRole("button", { name: "Portions by diet" })).not.toBeInTheDocument()
    expect(screen.queryByText("Restrictions may overlap.")).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Allergies and other requests" })).toBeVisible()
    expect(screen.getByRole("columnheader", { name: "Participant / diet" })).toBeInTheDocument()
    expect(screen.queryByRole("columnheader", { name: "Portions" })).not.toBeInTheDocument()
  })

  it("shows the counts and the allergies of the first term", async () => {
    renderPage()
    await showByCategory()
    // The selected tab names the section: its h2 is only for screen readers (DESIGN.md, event header).
    expect(await screen.findByRole("heading", { level: 2, name: "Meals" })).toHaveClass("sr-only")
    expect(screen.getAllByText("Diners: 10", { exact: true })[0]).toBeVisible()
    expect(screen.queryByText("Each participant is counted once.")).not.toBeInTheDocument()
    expect(screen.queryByRole("link", { name: "Back to event overview" })).not.toBeInTheDocument()
    expectRow("Adam Dvořák", "Peanuts")
    expectRow("Jana Nováková", "Milk protein")
    expect(screen.getByRole("button", { name: "Special requests · 1" })).toBeVisible()
    expectRow("Adam Dvořák", "Early dinner")
  })

  it("shows later arrivals and earlier departures independently of the dietary grouping", async () => {
    renderPage()
    await showByCategory()
    expect(
      await screen.findByRole("heading", { name: "Later arrivals and earlier departures" }),
    ).toBeVisible()
    expect(screen.getByText("Adam Dvořák · Tue 13 Jul 10:30")).toBeVisible()
    expect(screen.getByText("Adam Dvořák · Sun 18 Jul 16:00")).toBeVisible()
    expect(screen.getByText("Petr Svoboda · Sat 17 Jul 15:00")).toBeVisible()
  })

  it("orders each stay list by time, surname and given name on screen and in print", async () => {
    const term = terms[0]!
    const stays = [
      { firstName: "Běla", lastName: "Adamová", arrival: "13T10:30", departure: "17T15:00" },
      { firstName: "Cyril", lastName: "Beneš", arrival: "13T10:30", departure: "17T15:00" },
      { firstName: "Anna", lastName: "Adamová", arrival: "13T10:30", departure: "17T15:00" },
      { firstName: "Zora", lastName: "Veselá", arrival: "12T18:00", departure: "18T16:00" },
      { firstName: "Adam", lastName: "Dvořák", arrival: null, departure: "17T08:00" },
      { firstName: "Eva", lastName: "Holá", arrival: "13T09:00", departure: null },
    ].map(({ firstName, lastName, arrival, departure }, index) => ({
      applicationId: `stay-${index}`,
      firstName,
      lastName,
      email: "test@example.com",
      phone: null,
      lateArrival: arrival && `2027-07-${arrival}`,
      earlyDeparture: departure && `2027-07-${departure}`,
    }))
    renderPage([{ ...term, stays }])

    for (const [heading, action, expected] of [
      [
        "Later arrival",
        "arrival",
        [
          "Zora Veselá · Mon 12 Jul 18:00",
          "Eva Holá · Tue 13 Jul 09:00",
          "Anna Adamová · Tue 13 Jul 10:30",
          "Běla Adamová · Tue 13 Jul 10:30",
          "Cyril Beneš · Tue 13 Jul 10:30",
        ],
      ],
      [
        "Earlier departure",
        "departure",
        [
          "Adam Dvořák · Sat 17 Jul 08:00",
          "Anna Adamová · Sat 17 Jul 15:00",
          "Běla Adamová · Sat 17 Jul 15:00",
          "Cyril Beneš · Sat 17 Jul 15:00",
          "Zora Veselá · Sun 18 Jul 16:00",
        ],
      ],
    ] as const) {
      const section = (await screen.findByRole("heading", { name: heading })).parentElement!
      const entries = within(section).getAllByRole("listitem")
      expect(entries.map((entry) => entry.firstElementChild?.textContent)).toEqual(expected)
      expect(entries.map((entry) => entry.lastElementChild?.textContent)).toEqual(
        expected.map((line) => line.replace(" · ", ` · ${action} `)),
      )
    }
  })

  it("shows one row per day with the three meals and zero counts", async () => {
    renderPage()
    const table = await screen.findByRole("table", { name: "Meal counts by day" })
    expect(
      within(table)
        .getAllByRole("columnheader")
        .map((cell) => cell.textContent),
    ).toEqual(["Day", "Breakfast", "Lunch", "Dinner"])
    const rows = within(table).getAllByRole("row")
    expect(rows).toHaveLength(3)
    expect(within(rows[1]!).getByRole("rowheader")).toHaveAccessibleName("Mon 12 Jul")
    expect(
      within(rows[1]!)
        .getAllByRole("cell")
        .map((cell) => cell.textContent),
    ).toEqual(["Breakfast0", "Lunch9", "Dinner9"])
    // The card clips the hover of the last row to its corners; on a phone the counts are big
    // and the date tile small (jsdom has no layout).
    expect(table.closest("[data-slot=card]")).toHaveClass("overflow-hidden")
    expect(within(rows[1]!).getAllByRole("cell")[0]).toHaveClass("max-sm:text-xl")
    expect(rows[1]!.querySelector("[data-slot=date-tile]")).toHaveClass("max-sm:w-10")
  })

  it("lets each category card keep its own height", async () => {
    renderPage()
    await showByCategory()
    const grid = screen.getByRole("button", { name: /^Allergies/ }).closest(".grid")
    expect(grid).toHaveClass("items-start")
    expect(grid).not.toHaveClass("items-stretch")
  })

  it("expands a day into its combinations, one row each, and collapses it again", async () => {
    const user = userEvent.setup()
    renderPage()
    const table = await screen.findByRole("table", { name: "Meal counts by day" })
    expect(within(table).getAllByRole("row")).toHaveLength(3)
    const toggle = within(table).getByRole("button", { name: "Expand Mon 12 Jul" })
    expect(toggle).toHaveAttribute("aria-expanded", "false")
    await user.click(toggle)
    expect(within(table).getByRole("button", { name: "Collapse Mon 12 Jul" })).toHaveAttribute(
      "aria-expanded",
      "true",
    )
    const rows = within(table)
      .getAllByRole("row")
      .flatMap((row) => within(row).queryAllByRole("rowheader"))
      .map((header) => header.getAttribute("aria-label") ?? header.textContent)
    // Regular meal first, "A + b" with the second name in lower case, and the other day stays collapsed.
    expect(rows).toEqual([
      "Mon 12 Jul",
      "Regular",
      "Vegetarian",
      "Vegetarian + gluten-free",
      "Tue 13 Jul",
    ])
    const combo = within(table).getByRole("rowheader", { name: "Vegetarian + gluten-free" })
    expect(
      within(combo.closest("tr")!)
        .getAllByRole("cell")
        .map((cell) => cell.textContent),
    ).toEqual(["0", "1", "1"])
    // Combinations with nothing at any meal of the day are not sent, so nothing hides "gf" here.
    expect(within(table).queryByRole("rowheader", { name: "Gluten-free" })).not.toBeInTheDocument()
    await user.click(within(table).getByRole("button", { name: "Collapse Mon 12 Jul" }))
    expect(within(table).getAllByRole("row")).toHaveLength(3)
  })

  it("groups the combinations by meal for the mobile layout once a day is expanded", async () => {
    const user = userEvent.setup()
    renderPage()
    const table = await screen.findByRole("table", { name: "Meal counts by day" })
    await user.click(within(table).getByRole("button", { name: "Expand Tue 13 Jul" }))
    const dinner = within(table)
      .getAllByRole("term")
      .filter((term) => term.textContent === "Dinner")
    expect(dinner).toHaveLength(1)
    expect(dinner[0]!.nextElementSibling).toHaveTextContent("10")
    expect(dinner[0]!.closest("dl")).toHaveTextContent("Regular6")
    expect(dinner[0]!.closest("dl")).toHaveTextContent("Gluten-free1")
  })

  it("prints every day with all combinations, whatever is expanded on screen", async () => {
    renderPage()
    await screen.findByRole("table", { name: "Meal counts by day" })
    const printed = document
      .querySelector<HTMLElement>("[data-print-area]")!
      .querySelector("[data-testid=print-daily-meals]")!
    const lines = [...printed.querySelectorAll("tr")].map((row) =>
      [...row.children].map((cell) => cell.textContent).join("|"),
    )
    expect(lines).toEqual([
      "Day|Breakfast|Lunch|Dinner",
      "Mon 12 Jul|0|9|9",
      "Regular|0|5|5",
      "Vegetarian|0|3|3",
      "Vegetarian + gluten-free|0|1|1",
      "Tue 13 Jul|9|10|10",
      "Regular|6|6|6",
      "Vegetarian|3|3|3",
      "Gluten-free|0|1|1",
    ])
  })

  it("shows the item count in each section header and starts expanded", async () => {
    renderPage()
    await showByCategory()
    for (const name of ["Allergies · 2", "Special requests · 1"]) {
      expect(await screen.findByRole("button", { name })).toHaveAttribute("aria-expanded", "true")
    }
  })

  it("collapses and expands a section on its own", async () => {
    const user = userEvent.setup()
    renderPage()
    await showByCategory()
    const allergies = await screen.findByRole("button", { name: "Allergies · 2" })
    await user.click(allergies)
    expect(allergies).toHaveAttribute("aria-expanded", "false")
    expect(screen.getByRole("button", { name: "Special requests · 1" })).toHaveAttribute(
      "aria-expanded",
      "true",
    )
    // Closed content stays in the DOM (hidden by a class that print undoes), so print shows it all.
    expect(screen.getByText("Peanuts").closest("[data-slot=accordion-content]")).toHaveAttribute(
      "data-state",
      "closed",
    )
    await user.click(allergies)
    expect(allergies).toHaveAttribute("aria-expanded", "true")
  })

  it("keeps all dietary notes for the same application together", async () => {
    renderPage()
    const notes = await screen.findByRole("table", { name: "Allergies and other requests" })
    const adam = within(notes).getByRole("row", { name: /Adam Dvořák.*Peanuts/ })
    expect(within(adam).getByText("Early dinner")).toBeVisible()
    expect(within(notes).getAllByRole("row")).toHaveLength(3)
  })

  it("exports daily totals, combinations and notes with team allergies and the diner count", async () => {
    const user = userEvent.setup()
    renderPage([
      {
        ...terms[0]!,
        team: [
          { id: "team-1", name: "Jana Zelená", allergies: "Sesame", optionIds: [] },
          { id: "team-2", name: "Jan Modrý", allergies: null, optionIds: ["veg"] },
        ],
      },
    ])
    await user.click(await screen.findByRole("button", { name: "Export" }))
    await waitFor(() => expect(toFile).toHaveBeenCalledWith("Kitchen summary.xlsx"))
    const [daily, notes, summary] = writeXlsxFile.mock.calls[0]![0]
    const term = "12–19 Jul 2027 · Summer week"
    expect(writeXlsxFile.mock.calls[0]![0].map((sheet) => sheet.sheet)).toEqual([
      "Meal counts by day",
      "Diner notes",
      "Term",
    ])
    const day12 = spreadsheetDate("2027-07-12")
    const day13 = spreadsheetDate("2027-07-13")
    expect(daily?.data).toEqual([
      ["Term", "Day", "Combination", "Breakfast", "Lunch", "Dinner"].map((value) => ({
        value,
        fontWeight: "bold",
      })),
      [term, day12, "Daily total", 0, 9, 9],
      [term, day12, "Regular", 0, 5, 5],
      [term, day12, "Vegetarian", 0, 3, 3],
      [term, day12, "Vegetarian + gluten-free", 0, 1, 1],
      [term, day13, "Daily total", 9, 10, 10],
      [term, day13, "Regular", 6, 6, 6],
      [term, day13, "Vegetarian", 3, 3, 3],
      [term, day13, "Gluten-free", 0, 1, 1],
    ])
    expect(notes?.data).toContainEqual([
      term,
      "Adam Dvořák",
      "Peanuts",
      "Early dinner",
      spreadsheetDateTime("2027-07-13T10:30"),
      spreadsheetDateTime("2027-07-18T16:00"),
      "test@example.com",
      null,
    ])
    expect(notes?.data).toContainEqual([
      term,
      "Petr Svoboda",
      undefined,
      undefined,
      null,
      spreadsheetDateTime("2027-07-17T15:00"),
      "test@example.com",
      null,
    ])
    expect(notes?.data).toContainEqual([
      term,
      "Jana Zelená (Team)",
      "Sesame",
      null,
      null,
      null,
      null,
      null,
    ])
    expect(notes?.data.flat()).not.toContain("Jan Modrý (Team)")
    expect(summary?.data).toEqual([
      ["Term", "Diner count"].map((value) => ({ value, fontWeight: "bold" })),
      [term, 10],
    ])
  })

  it("exports the selected term's scheduled meals in column order", async () => {
    const user = userEvent.setup()
    const customTerm: KitchenTerm = {
      ...terms[1]!,
      total: 3,
      meals: [
        { id: "snack", name: "Morning snack", time: "10:00" },
        { id: "lunch", name: "Late lunch", time: "14:00" },
        { id: "supper", name: "Supper", time: "19:00" },
        { id: "night-snack", name: "Night snack", time: "21:00" },
      ],
      dailyMeals: [
        {
          date: "2027-08-02",
          counts: { "night-snack": 0, supper: 3, lunch: 2, snack: 1 },
          combinations: [
            {
              optionIds: ["veg"],
              counts: { lunch: 2, snack: 0, "night-snack": 0, supper: 2 },
            },
            {
              optionIds: ["gf"],
              counts: { snack: 1, supper: 1, "night-snack": 0, lunch: 0 },
            },
          ],
        },
      ],
    }
    writeXlsxFile.mockClear()
    renderPage([terms[0]!, customTerm])

    await user.click(await screen.findByRole("combobox", { name: "Term" }))
    await user.click(await screen.findByRole("option", { name: /Aug 2027/ }))
    await user.click(await screen.findByRole("button", { name: "Export" }))

    await waitFor(() => expect(writeXlsxFile).toHaveBeenCalledOnce())
    const [daily] = writeXlsxFile.mock.calls[0]![0]
    expect(daily?.data).toEqual([
      ["Term", "Day", "Combination", "Morning snack", "Late lunch", "Supper", "Night snack"].map(
        (value) => ({ value, fontWeight: "bold" }),
      ),
      ["2–9 Aug 2027", spreadsheetDate("2027-08-02"), "Daily total", 1, 2, 3, 0],
      ["2–9 Aug 2027", spreadsheetDate("2027-08-02"), "Vegetarian", 0, 2, 2, 0],
      ["2–9 Aug 2027", spreadsheetDate("2027-08-02"), "Gluten-free", 1, 0, 1, 0],
    ])
  })

  it("switches the term", async () => {
    const user = userEvent.setup()
    renderPage()
    await showByCategory()
    await user.click(await screen.findByRole("combobox", { name: "Term" }))
    await user.click(await screen.findByRole("option", { name: /Aug 2027/ }))
    // The restrictions of the chosen term are named by a request for that term.
    await waitFor(() =>
      expect((vi.mocked(globalThis.fetch).mock.calls.at(-1)?.[0] as Request).url).toMatch(
        new RegExp(`/meals/summary\\?termId=${terms[1]!.termId}`),
      ),
    )
    const table = await screen.findByRole("table", { name: "Meal counts by day" })
    expect(within(table).getAllByRole("rowheader")).toHaveLength(1)
    expect(within(table).getByRole("rowheader")).toHaveAccessibleName("Mon 2 Aug")
    expect(screen.queryByText("Peanuts")).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /^Special requests/ })).not.toBeInTheDocument()
    expect(
      screen.queryByRole("heading", { name: "Later arrivals and earlier departures" }),
    ).not.toBeInTheDocument()
  })

  describe("access log of the summary", () => {
    const posted = () => posts

    it("waits for an audited read before displaying or outputting a cached summary", async () => {
      const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
      client.setQueryData(kitchenSummaryQueryOptions("e1").queryKey, terms)
      const pendingRead = Promise.withResolvers<void>()
      renderPage(terms, undefined, { client, beforeRead: pendingRead.promise })

      expect(await screen.findByText("Loading…")).toBeVisible()
      expect(screen.queryByText("Peanuts")).not.toBeInTheDocument()
      expect(screen.queryByRole("button", { name: "Print summary" })).not.toBeInTheDocument()
      expect(screen.queryByRole("button", { name: "Export" })).not.toBeInTheDocument()

      pendingRead.resolve()
      expect(await screen.findByRole("button", { name: "Print summary" })).toBeVisible()
      expect(screen.getAllByText("Peanuts").length).toBeGreaterThan(0)
    })

    it("records the print before printing, once", async () => {
      const print = vi.spyOn(window, "print").mockImplementation(() => undefined)
      renderPage()
      await userEvent.setup().click(await screen.findByRole("button", { name: "Print summary" }))
      await waitFor(() => expect(print).toHaveBeenCalledOnce())

      expect(posted()).toHaveLength(1)
      expect(posted()[0]!.url).toMatch(/\/meals\/summary\/access$/)
      expect(posted()[0]!.body).toMatchObject({
        action: "PRINT",
        termId: terms[0]!.termId,
        snapshotProof: terms[0]!.snapshotProof,
      })
      expect(
        (posted()[0]!.body as { applicationIds: string[] }).applicationIds.length,
      ).toBeGreaterThan(0)
    })

    it("does not print a different term if the audit response arrives after selection changes", async () => {
      const print = vi.spyOn(window, "print").mockImplementation(() => undefined)
      const pendingRecord = Promise.withResolvers<void>()
      renderPage(terms, pendingRecord.promise)
      const user = userEvent.setup()
      await user.click(await screen.findByRole("button", { name: "Print summary" }))
      await waitFor(() => expect(posted()).toHaveLength(1))

      const select = screen.getByRole("combobox", { name: "Term" })
      await user.click(select)
      await user.click(await screen.findByRole("option", { name: /Aug 2027/ }))
      await waitFor(() =>
        expect(screen.getByRole("combobox", { name: "Term" })).toHaveTextContent(/Aug 2027/),
      )
      pendingRecord.resolve()

      // A second click must print the new term with its own audit request.
      await waitFor(() =>
        expect(screen.getByRole("button", { name: "Print summary" })).toBeVisible(),
      )
      expect(print).not.toHaveBeenCalled()
      await user.click(screen.getByRole("button", { name: "Print summary" }))
      await waitFor(() => expect(print).toHaveBeenCalledOnce())
      expect(posted()[1]?.body).toMatchObject({
        action: "PRINT",
        termId: terms[1]!.termId,
        snapshotProof: terms[1]!.snapshotProof,
      })
    })

    it("does not print when the print could not be recorded", async () => {
      const print = vi.spyOn(window, "print").mockImplementation(() => undefined)
      renderPage()
      const user = userEvent.setup()
      await user.click(await screen.findByRole("button", { name: "Print summary" }))
      await waitFor(() => expect(print).toHaveBeenCalledOnce())
      print.mockClear()
      vi.mocked(globalThis.fetch).mockImplementation(() =>
        Promise.resolve(new Response("{}", { status: 500 })),
      )

      await user.click(screen.getByRole("button", { name: "Print summary" }))

      await waitFor(() =>
        expect(notifyError).toHaveBeenCalledWith(
          "The print could not be recorded, so the summary was not printed.",
        ),
      )
      expect(print).not.toHaveBeenCalled()
    })

    it("takes Ctrl+P over: it records, then prints with the restrictions", async () => {
      let isSensitiveHidden: boolean | undefined
      const print = vi.spyOn(window, "print").mockImplementation(() => {
        isSensitiveHidden = document
          .querySelector("[data-print-area]")
          ?.classList.contains("print:[&_[data-sensitive]]:hidden")
      })
      renderPage()
      await screen.findByRole("button", { name: "Print summary" })

      const event = new KeyboardEvent("keydown", { key: "p", ctrlKey: true, cancelable: true })
      window.dispatchEvent(event)

      expect(event.defaultPrevented).toBe(true)
      await waitFor(() => expect(print).toHaveBeenCalledOnce())
      expect(posted()).toHaveLength(1)
      expect(isSensitiveHidden).toBe(false)
    })

    it("leaves the restrictions out of a print the browser menu starts", async () => {
      renderPage()
      await screen.findByRole("button", { name: "Print summary" })

      expect(document.querySelector("[data-print-area]")).toHaveClass(
        "print:[&_[data-sensitive]]:hidden",
      )
      expect(posted()).toHaveLength(0)
    })

    it("records the export before the file is made", async () => {
      writeXlsxFile.mockClear()
      renderPage()
      await userEvent.setup().click(await screen.findByRole("button", { name: "Export" }))

      await waitFor(() => expect(writeXlsxFile).toHaveBeenCalledOnce())
      expect(posted()[0]!.body).toMatchObject({ action: "EXPORT", termId: terms[0]!.termId })
    })
  })

  it("prints the summary and links to the options", async () => {
    const user = userEvent.setup()
    const print = vi.spyOn(window, "print").mockImplementation(() => undefined)
    renderPage()
    await user.click(await screen.findByRole("button", { name: "Print summary" }))
    await waitFor(() => expect(print).toHaveBeenCalledOnce())
    const printArea = document.querySelector<HTMLElement>("[data-print-area]")!
    expect(within(printArea).getByText("Summer camp")).toBeInTheDocument()
    expect(within(printArea).getByText(/Term: .* · Summer week · Diners:/)).toBeInTheDocument()
    // The screen table is hidden in print; the printed one (every day, all combinations) is aria-hidden.
    expect(
      within(printArea)
        .getByRole("table", { name: "Meal counts by day" })
        .closest("[data-slot=card]"),
    ).toHaveClass("print:hidden")
    expect(within(printArea).getByTestId("print-daily-meals")).toHaveClass("print:table")
    expect(within(printArea).queryByText("Restrictions may overlap.")).not.toBeInTheDocument()
    expect(
      within(printArea).getByText("Adam Dvořák · arrival Tue 13 Jul 10:30"),
    ).toBeInTheDocument()
    expect(
      within(printArea).getByText("Adam Dvořák · departure Sun 18 Jul 16:00"),
    ).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Set up meal options" })).toHaveAttribute(
      "href",
      "/organizer/events/e1/meals/options",
    )
  })

  // Editing is not printed and has no grouping: its only action is the meal options, kept in sight.
  it("saves an explicit lunch independently of the inherited lunch and can reset it", async () => {
    const user = userEvent.setup()
    renderPage()
    await screen.findByRole("combobox", { name: "Grouping" })
    const { meals, termId, name, startsOn, endsOn } = terms[0]!
    let bounds: TermMealBounds = { firstMealId: null, lastMealId: null }
    const save = vi.fn<(next: TermMealBounds) => void>((next) => {
      bounds = next
    })
    vi.mocked(globalThis.fetch).mockImplementation(async (input) => {
      if (!(input instanceof Request)) throw new Error("Expected a request")
      if (input.method === "PUT") {
        save((await input.json()) as TermMealBounds)
        return new Response(null, { status: 204 })
      }
      return Response.json({
        meals,
        defaultMealId: "lunch",
        terms: [{ termId, name, startsOn, endsOn, ...bounds }],
      })
    })

    await user.click(screen.getByRole("radio", { name: "Meals and times" }))
    const edit = await screen.findByRole("button", { name: /^Edit term meals/ })
    await user.click(edit)
    const first = await screen.findByRole("combobox", { name: "First meal" })
    expect(first).toHaveTextContent("Default · Mon 12 Jul · Lunch")
    // Both meals are labelled fields of the same kind, the term describes the dialog.
    expect(screen.getByText("First meal", { selector: "label" })).toBeVisible()
    expect(screen.getByText("Last meal", { selector: "label" })).toBeVisible()
    expect(screen.getByRole("dialog")).toHaveAccessibleDescription(/Jul/)
    await user.click(first)
    await user.click(await screen.findByRole("option", { name: "Mon 12 Jul · Lunch" }))
    await user.click(screen.getByRole("button", { name: "Save" }))
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    expect(save).toHaveBeenLastCalledWith({ firstMealId: "lunch", lastMealId: null })

    await user.click(edit)
    await user.click(await screen.findByRole("combobox", { name: "First meal" }))
    await user.click(await screen.findByRole("option", { name: "Default · Mon 12 Jul · Lunch" }))
    await user.click(screen.getByRole("button", { name: "Save" }))
    await vi.waitFor(() => {
      expect(save).toHaveBeenLastCalledWith({ firstMealId: null, lastMealId: null })
    })
  })

  it("drops the print and the grouping in the editing view", async () => {
    const user = userEvent.setup()
    renderPage()
    await user.click(await screen.findByRole("radio", { name: "Edit meal preferences" }))
    expect(await screen.findByText("9 confirmed participants")).toBeVisible()
    expect(screen.queryByRole("button", { name: "Print summary" })).not.toBeInTheDocument()
    expect(screen.queryByRole("combobox", { name: "Grouping" })).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "More actions" })).not.toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Set up meal options" })).toBeVisible()
    await waitFor(() =>
      expect(
        vi
          .mocked(globalThis.fetch)
          .mock.calls.some(
            ([request]) =>
              new URL((request as Request).url).searchParams.get("includeRestrictions") === "false",
          ),
      ).toBe(true),
    )
  })

  it("shows a very long allergy note in full, wrapped and never clipped (#731)", async () => {
    const note = `Ořechy, ${"bez lepku a laktózy ".repeat(60)}${"x".repeat(200)}`
    const long = [
      {
        ...terms[0]!,
        allergies: [
          {
            applicationId: "a1",
            firstName: "Adam",
            lastName: "Dvořák",
            email: "test@example.com",
            phone: null,
            allergies: note,
          },
        ],
      },
    ]
    renderPage(long)
    const cells = (await screen.findAllByText(note)).map((node) => node.closest("td")!)
    expect(cells.length).toBeGreaterThan(0)
    for (const cell of cells) {
      expect(cell).toHaveClass("wrap-anywhere", "whitespace-pre-line")
      expect(cell.className).not.toMatch(/truncate|line-clamp|text-ellipsis|overflow-hidden/)
    }
  })
})
