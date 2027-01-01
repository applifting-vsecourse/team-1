import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router"
import { act, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { i18n } from "@/i18n"
import { roomCapacityIncreaseKey } from "@/lib/room-capacity-increase"
import { CapacityPage } from "@/routes/organizer/_app/events/$eventId/-CapacityPage"

const figures = (overrides: object) => ({
  capacity: 0,
  confirmed: 0,
  free: 0,
  waitlisted: 0,
  ...overrides,
})
const base = { id: "t1", name: "Letní turnus 1", startsOn: "2027-07-12", endsOn: "2027-07-18" }

const gendered = {
  eventId: "e1",
  terms: [
    {
      ...base,
      roomMode: "GENDERED",
      roomCount: 2,
      ...figures({ capacity: 10, confirmed: 7, free: 3, waitlisted: 2 }),
      byGender: {
        FEMALE: figures({ capacity: 5, confirmed: 2, free: 3, waitlisted: 0 }),
        MALE: figures({ capacity: 5, confirmed: 5, free: 0, waitlisted: 4 }),
      },
    },
  ],
}
const shared = {
  eventId: "e1",
  terms: [
    {
      ...base,
      roomMode: "SHARED",
      roomCount: 2,
      ...figures({ capacity: 100, confirmed: 78, free: 22, waitlisted: 3 }),
      byGender: null,
    },
  ],
}

function renderPage(
  body: unknown,
  status = 200,
  props: {
    termId?: string
  } = {},
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } }),
) {
  vi.spyOn(globalThis, "fetch").mockImplementation(() =>
    Promise.resolve(
      new Response(JSON.stringify(body), {
        status,
        headers: { "Content-Type": "application/json" },
      }),
    ),
  )
  const rootRoute = createRootRoute()
  const page = createRoute({
    getParentRoute: () => rootRoute,
    path: "/",
    component: () => (
      <CapacityPage
        eventId="e1"
        {...props}
      />
    ),
  })
  const router = createRouter({
    routeTree: rootRoute.addChildren([page]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  })
  render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
}

afterEach(async () => {
  vi.restoreAllMocks()
  await act(() => i18n.changeLanguage("en"))
})

describe("CapacityPage", () => {
  it.each([
    ["t1", 5, true],
    ["other-term", 5, false],
    ["t1", 99, false],
  ] as const)(
    "shows the room increase only for the saved term and matching totals (%s, %i)",
    async (id, femaleBeds, isShown) => {
      const client = new QueryClient()
      client.setQueryData(roomCapacityIncreaseKey("e1", id), {
        gender: "FEMALE",
        addedBeds: 2,
        capacity: { FEMALE: femaleBeds, MALE: 5, total: femaleBeds + 5 },
      })
      renderPage(gendered, 200, { termId: "t1" }, client)
      await screen.findByText("2 / 5")
      expect(Boolean(screen.queryByText("Women's capacity increased · Beds added: 2"))).toBe(
        isShown,
      )
      expect(Boolean(screen.queryByText(/Women · Confirmed: 2 \/ 5 · Free beds: 3/))).toBe(isShown)
    },
  )

  it("lists every term with bars for women and men and no percent text", async () => {
    renderPage(gendered)

    expect(await screen.findByRole("heading", { name: "Occupancy of all terms" })).toBeVisible()
    expect(screen.getByText("2 / 5")).toBeVisible()
    expect(screen.getByText("5 / 5")).toBeVisible()
    expect(screen.getAllByRole("progressbar")).toHaveLength(2)
    expect(screen.queryByText(/%/)).not.toBeInTheDocument()
  })

  it("makes the whole row a link to the term detail", async () => {
    renderPage(gendered)

    const row = await screen.findByRole("link", { name: /Letní turnus 1/ })
    expect(row.getAttribute("href")).toContain("termId=t1")
    // The numbers are not links of their own.
    expect(screen.queryByRole("link", { name: "2" })).not.toBeInTheDocument()
  })

  it("shows one bar and the free places per term with shared rooms", async () => {
    renderPage(shared)

    expect(await screen.findByText("78 / 100")).toBeVisible()
    expect(screen.getByText("22")).toBeVisible()
    expect(screen.getAllByRole("progressbar")).toHaveLength(1)
  })

  it("opens the detail of a term with cards linking to the confirmed applications", async () => {
    renderPage(gendered, 200, {
      termId: "t1",
    })

    expect(await screen.findByRole("heading", { name: "Letní turnus 1" })).toBeVisible()
    expect(screen.getByRole("link", { name: "All terms" })).toHaveAttribute(
      "href",
      "/organizer/events/e1/capacity",
    )
    expect(screen.getByRole("link", { name: "Manage rooms" })).toHaveAttribute(
      "href",
      "/organizer/events/e1/rooms?termId=t1",
    )
    const women = screen.getByRole("link", { name: /Women · capacity 5 beds.*View applications/ })
    expect(
      screen.getByRole("heading", { name: /Women · capacity 5 beds/ }).parentElement,
    ).toHaveTextContent("2 / 5")
    expect(
      screen.getByRole("heading", { name: /Women · capacity 5 beds/ }).parentElement,
    ).not.toHaveTextContent(/free places|Rooms:/)
    for (const part of ["term=t1", "status=CONFIRMED", "gender=FEMALE"]) {
      expect(women.getAttribute("href")).toContain(part)
    }
    expect(
      screen
        .getByRole("link", { name: /Women · capacity 5 beds.*Waitlisted/ })
        .getAttribute("href"),
    ).toContain("status=WAITLISTED")
    expect(
      screen.getByRole("heading", { name: /Total term capacity/ }).parentElement,
    ).toHaveTextContent("7 / 10")
    expect(screen.getByText("Free places for women cannot be used for men.")).toBeVisible()
    expect(screen.queryByText(/places left in total/)).not.toBeInTheDocument()
  })

  it.each([
    [100, "@[13rem]:text-4xl"],
    [1000, "@[17rem]:text-4xl"],
  ])("grows the figures only where %i beds and the triangle fit", async (capacity, size) => {
    const term = { ...shared.terms[0], capacity, confirmed: capacity + 15, free: -15 }
    renderPage({ ...shared, terms: [term] }, 200, { termId: "t1" })

    expect(await screen.findByText(`${capacity + 15} / ${capacity}`)).toHaveClass(
      size,
      "leading-8",
      "@[13rem]:leading-10",
    )
  })

  it("warns when more are confirmed than there are beds", async () => {
    const over = structuredClone(gendered)
    over.terms[0]!.byGender.FEMALE = figures({ capacity: 5, confirmed: 5 })
    over.terms[0]!.byGender.MALE = figures({ capacity: 5, confirmed: 6, free: -1, waitlisted: 0 })
    renderPage(over, 200, { termId: "t1" })

    expect(await screen.findByText("6 / 5")).not.toHaveClass("text-destructive")
    // Full (the women) is not over; only the men get the triangle, and there is no alert.
    expect(screen.getAllByRole("button", { name: /^Over capacity/ })).toHaveLength(1)
    await userEvent.setup().hover(screen.getByRole("button", { name: "Over capacity: 1" }))
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Over capacity: 1")
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
    expect(screen.queryByText(/missing/)).not.toBeInTheDocument()
  })

  it("keeps the triangle of a listed term outside the link that covers its row", async () => {
    const over = structuredClone(shared)
    Object.assign(over.terms[0]!, { confirmed: 102, free: -2 })
    renderPage(over)

    const triangle = await screen.findByRole("button", { name: "Over capacity: 2" })
    expect(triangle.closest("a")).toBeNull()
    expect(screen.getByText("102 / 100")).not.toHaveClass("text-destructive")
    // The free places column stops at zero; the triangle carries the excess.
    expect(screen.queryByText("-2")).not.toBeInTheDocument()
    expect(screen.getByText("0")).toBeVisible()
    expect(screen.getByRole("link", { name: /Letní turnus 1/ })).toHaveAttribute(
      "href",
      expect.stringContaining("termId=t1"),
    )
  })

  describe("bed counts agree with the number", () => {
    const womenBeds = [
      { beds: 1, cs: "lůžko", en: "bed" },
      { beds: 2, cs: "lůžka", en: "beds" },
      { beds: 4, cs: "lůžka", en: "beds" },
      { beds: 0, cs: "lůžek", en: "beds" },
      { beds: 5, cs: "lůžek", en: "beds" },
      { beds: 22, cs: "lůžek", en: "beds" },
    ]
    const withWomenBeds = (beds: number) => {
      const body = structuredClone(gendered)
      body.terms[0]!.byGender.FEMALE = figures({ capacity: beds, free: beds })
      return body
    }

    it.each(womenBeds)("in Czech for $beds women's beds", async ({ beds, cs }) => {
      await act(() => i18n.changeLanguage("cs"))
      renderPage(withWomenBeds(beds), 200, { termId: "t1" })

      expect(
        await screen.findByRole("link", {
          name: `Ženy · kapacita ${beds} ${cs} · Zobrazit přihlášky`,
        }),
      ).toBeVisible()
      expect(screen.queryByText(`${beds} ${cs} pro ženy · 5 pro muže`)).not.toBeInTheDocument()
    })

    it.each(womenBeds)("in English for $beds women's beds", async ({ beds, en }) => {
      renderPage(withWomenBeds(beds), 200, { termId: "t1" })

      expect(
        await screen.findByRole("link", {
          name: `Women · capacity ${beds} ${en} · View applications`,
        }),
      ).toBeVisible()
      expect(screen.queryByText(`${beds} ${en} for women · 5 for men`)).not.toBeInTheDocument()
    })
  })

  it("explains an unfinished event without terms and offers to add one", async () => {
    renderPage({ ...shared, terms: [] })
    expect(await screen.findByText("The event is not finished yet")).toBeTruthy()
    expect(screen.getByRole("link", { name: "Add term and price" })).toBeTruthy()
    expect(screen.queryByText(/Capacity comes from the beds/)).toBeNull()
  })

  it("explains an unfinished event without rooms instead of showing empty bars", async () => {
    renderPage({
      ...gendered,
      terms: gendered.terms.map((term) => ({ ...term, roomCount: 0 })),
    })
    expect(await screen.findByText("The event is not finished yet")).toBeTruthy()
    expect(screen.getByText("Rooms are missing.")).toBeTruthy()
    expect(screen.getByRole("link", { name: "Add room" })).toBeTruthy()
    expect(screen.queryByRole("link", { name: "Add term and price" })).toBeNull()
  })

  it("shows an error state", async () => {
    renderPage({ statusCode: 500, code: "INTERNAL", message: "Boom" }, 500)
    expect(await screen.findByRole("alert")).toBeTruthy()
  })
})
