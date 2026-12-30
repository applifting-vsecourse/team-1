import { useState } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router"
import { act, configure, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { HTTPError, TimeoutError } from "ky"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { i18n } from "@/i18n"

import { ApplicationsPage } from "@/features/event-overview/components/ApplicationsPage"
import type { ApplicationsSearch } from "@/features/event-overview/lib/applications-search"

const { get, post, notifySuccess } = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  notifySuccess: vi.fn(),
}))
vi.mock("@/lib/notify", () => ({ notify: { success: notifySuccess } }))
vi.mock("@/lib/api-client", () => ({
  api: { get, post },
  apiErrorCode: (error: { code?: string }) => error?.code,
}))
// The page loads several queries and renders a table and a card list; a pre-push run is slower.
configure({ asyncUtilTimeout: 5000 })
Element.prototype.hasPointerCapture = () => false
Element.prototype.scrollIntoView = vi.fn()

const row = (id: string, firstName: string, gender: "MALE" | "FEMALE", minute: number) => ({
  id,
  firstName,
  lastName: "Test",
  birthDate: "2011-05-04",
  gender,
  individualAccommodation: false,
  email: `${id}@example.com`,
  phone: null,
  variableSymbol: "1000",
  submittedAt: `2027-03-10T09:${String(minute).padStart(2, "0")}:00Z`,
  amountDueCzk: 0,
  amountPaidCzk: 0,
  amountOwedCzk: 0,
  amountOverpaidCzk: 0,
  paymentStatus: "NOTHING_DUE",
  terms: [
    {
      id: "t1",
      name: null,
      startsOn: "2027-07-12",
      endsOn: "2027-07-18",
      status: "TO_EVALUATE",
      priceCzk: 1000,
      waitlistPosition: null,
    },
  ],
})
const rows = [
  row("a1", "Adam", "MALE", 1),
  row("a2", "Petr", "MALE", 2),
  row("a3", "Jana", "FEMALE", 3),
]
const onFiltersChange = vi.fn()

function setup(filters: ApplicationsSearch = { status: "TO_EVALUATE", term: "t1" }, termCount = 1) {
  get.mockImplementation((path: string) => ({
    json: () =>
      Promise.resolve(
        path.endsWith("occupancy")
          ? {
              eventId: "e1",
              terms: Array.from({ length: termCount }, (_, index) => ({
                id: `t${index + 1}`,
                name: null,
                roomMode: "GENDERED",
                roomCount: 2,
                startsOn: "2027-07-12",
                endsOn: "2027-07-18",
                capacity: 4,
                confirmed: 2,
                free: 2,
                waitlisted: 0,
                byGender: null,
              })),
            }
          : path.endsWith("substitute-proposals")
            ? []
            : rows,
      ),
  }))
  // The previews and results come from each test.
  function Page() {
    const [current, setCurrent] = useState(filters)
    return (
      <ApplicationsPage
        eventId="e1"
        filters={current}
        onFiltersChange={(next) => {
          onFiltersChange(next)
          setCurrent(next)
        }}
      />
    )
  }
  const root = createRootRoute({ component: Page })
  const route = createRoute({ getParentRoute: () => root, path: "/" })
  const router = createRouter({
    routeTree: root.addChildren([route]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  })
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
}

const breakdown = (total: number, FEMALE: number, MALE: number) => ({
  total,
  byGender: { FEMALE, MALE },
})
const applicants = rows.map(({ id, firstName, lastName }) => ({
  applicationId: id,
  name: `${firstName} ${lastName}`,
}))
const sharedPreview = (confirm: number, rest: number, free: number, ordered = applicants) => ({
  selected: breakdown(confirm + rest, 0, confirm + rest),
  confirm: { ...breakdown(confirm, 0, confirm), applications: ordered.slice(0, confirm) },
  rest: { ...breakdown(rest, 0, rest), applications: ordered.slice(confirm, confirm + rest) },
  freePlaces: { FEMALE: free, MALE: free },
  isShared: true,
})
/** The body of the last call that evaluated; a preview may be fetched again afterwards. */
const lastEvaluation = (): unknown =>
  (post.mock.calls as [string, unknown][])
    .filter(([path]) => path === "organizer/events/e1/terms/t1/bulk-evaluation")
    .at(-1)?.[1]
const json = (value: unknown) => ({ json: () => Promise.resolve(value) })

beforeEach(() => vi.clearAllMocks())
const selectAll = async (user: ReturnType<typeof userEvent.setup>) =>
  user.click(await screen.findByRole("checkbox", { name: /Select all in the filter/ }))
const openDialog = async (user: ReturnType<typeof userEvent.setup>) => {
  await selectAll(user)
  await user.click(screen.getByRole("button", { name: "Evaluate" }))
  return screen.findByRole("dialog", { name: "Evaluate" })
}

const result = (overrides = {}) => ({
  confirmed: [],
  waitlisted: [],
  rejected: [],
  unchanged: [],
  ...overrides,
})

describe("previewing and evaluating the selected applications (#872)", () => {
  it("offers only Evaluate and Reject", async () => {
    setup()
    const user = userEvent.setup()
    await selectAll(user)
    const bulkActions = within(screen.getByRole("group", { name: "Selected" }))
    expect(bulkActions.getByRole("button", { name: "Evaluate" })).toBeInTheDocument()
    expect(bulkActions.queryByRole("button", { name: "Confirm" })).not.toBeInTheDocument()
    expect(bulkActions.queryByRole("button", { name: "Move to waitlist" })).not.toBeInTheDocument()
    expect(bulkActions.getByRole("button", { name: "Reject" })).toBeInTheDocument()
  })

  it("previews every name when everybody fits and only writes on confirmation", async () => {
    post.mockImplementation((path: string) =>
      json(
        path.endsWith("preview")
          ? sharedPreview(3, 0, 5)
          : result({ confirmed: ["a1", "a2", "a3"] }),
      ),
    )
    setup()
    const user = userEvent.setup()
    const dialog = await openDialog(user)

    expect(await within(dialog).findByText("To confirm: 3 (by order received)")).toBeInTheDocument()
    expect(within(dialog).queryByRole("radio")).toBeNull()
    expect(within(dialog).queryByRole("alert")).toBeNull()
    const submit = within(dialog).getByRole("button", { name: "Evaluate" })
    expect(submit).toBeEnabled()
    expect(within(dialog).getAllByRole("listitem")).toHaveLength(3)
    expect(lastEvaluation()).toBeUndefined()

    await user.click(submit)
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
    expect(lastEvaluation()).toEqual({
      json: {
        applicationIds: ["a1", "a2", "a3"],
        expectedPlan: { confirm: ["a1", "a2", "a3"], rest: [] },
      },
    })
    // Back on the list of all applications.
    expect(onFiltersChange).toHaveBeenLastCalledWith({ term: "t1" })
  })

  it("says how many of the selected are confirmed and requires a choice for the rest, with nothing selected beforehand", async () => {
    post.mockImplementation((path: string) =>
      json(path.endsWith("preview") ? sharedPreview(2, 1, 2) : result()),
    )
    setup()
    const user = userEvent.setup()
    const dialog = await openDialog(user)

    expect(
      await within(dialog).findByText("To confirm: 2 / 3 (by order received)"),
    ).toBeInTheDocument()
    expect(within(dialog).getByText("Do not fit: 1")).toBeInTheDocument()
    expect(within(dialog).getByRole("radio", { name: "Move to waitlist" })).not.toBeChecked()
    expect(within(dialog).getByRole("radio", { name: "Reject" })).not.toBeChecked()
    expect(within(dialog).getByRole("radio", { name: "Do nothing" })).not.toBeChecked()
    expect(within(dialog).queryByRole("alert")).toBeNull()
    await user.click(within(dialog).getByRole("button", { name: "Evaluate" }))
    expect(within(dialog).getByRole("alert")).toHaveTextContent(
      "Choose what happens to the applications that do not fit",
    )
    expect(within(dialog).getByRole("radiogroup")).toHaveAttribute("aria-invalid", "true")
    expect(
      within(dialog)
        .getAllByRole("list")
        .map((list) =>
          within(list)
            .getAllByRole("listitem")
            .map((item) => item.textContent),
        ),
    ).toEqual([["Adam Test", "Petr Test"], ["Jana Test"]])
    expect(post).toHaveBeenCalledTimes(1)
    expect(lastEvaluation()).toBeUndefined()
    await user.click(within(dialog).getByRole("radio", { name: "Move to waitlist" }))
    expect(within(dialog).queryByRole("alert")).toBeNull()
  })

  it.each([
    ["Move to waitlist", "WAITLIST", { waitlisted: ["a3"] }, "1 substitute"],
    ["Reject", "REJECT", { rejected: ["a3"] }, "1 rejected"],
    ["Do nothing", "KEEP", { unchanged: ["a3"] }, "1 unchanged"],
  ])(
    "evaluates after choosing %s for the rest and tells the split",
    async (option, rest, overrides, restText) => {
      post.mockImplementation((path: string) =>
        json(
          path.endsWith("preview")
            ? sharedPreview(2, 1, 2)
            : result({ confirmed: ["a1", "a2"], ...overrides }),
        ),
      )
      setup()
      const user = userEvent.setup()
      const dialog = await openDialog(user)
      await user.click(await within(dialog).findByRole("radio", { name: option }))
      if (rest === "KEEP") {
        expect(within(dialog).getByRole("radiogroup")).toHaveAccessibleDescription(
          "Jana Test will keep the Awaiting evaluation status.",
        )
      }
      await user.click(within(dialog).getByRole("button", { name: "Evaluate" }))

      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
      expect(lastEvaluation()).toEqual({
        json: {
          applicationIds: ["a1", "a2", "a3"],
          expectedPlan: { confirm: ["a1", "a2"], rest: ["a3"] },
          rest,
        },
      })
      expect(onFiltersChange).toHaveBeenLastCalledWith({ term: "t1" })
      expect(notifySuccess).toHaveBeenCalledWith(
        rest === "KEEP" ? "2 applications evaluated" : "3 applications evaluated",
        `2 confirmed · ${restText}`,
      )
    },
  )

  it("only closes the dialog when nobody fits and the organizer chooses Do nothing", async () => {
    post.mockImplementation(() => json(sharedPreview(0, 3, 0)))
    setup()
    const user = userEvent.setup()
    const dialog = await openDialog(user)
    await user.click(await within(dialog).findByRole("radio", { name: "Do nothing" }))
    expect(within(dialog).getByRole("radiogroup")).toHaveAccessibleDescription(
      "Nothing will change. The applications will keep the Awaiting evaluation status.",
    )

    await user.click(within(dialog).getByRole("button", { name: "Evaluate" }))

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
    expect(lastEvaluation()).toBeUndefined()
    expect(notifySuccess).not.toHaveBeenCalled()
    expect(onFiltersChange).not.toHaveBeenCalled()
    expect(screen.getByRole("checkbox", { name: /Select all in the filter/ })).toBeChecked()
  })

  it.each([
    {
      changed: { confirmed: ["a1"], waitlisted: ["a3"], unchanged: ["a2"] },
      title: "2 applications evaluated",
      description: "1 confirmed · 1 substitute · 1 unchanged",
    },
    {
      changed: { unchanged: ["a1", "a2", "a3"] },
      title: "Unchanged: 3",
      description: undefined,
    },
  ])("reports $title after evaluation", async ({ changed, title, description }) => {
    post.mockImplementation((path: string) =>
      json(path.endsWith("preview") ? sharedPreview(2, 1, 2) : result(changed)),
    )
    setup()
    const user = userEvent.setup()
    const dialog = await openDialog(user)
    await user.click(await within(dialog).findByRole("radio", { name: "Move to waitlist" }))
    await user.click(within(dialog).getByRole("button", { name: "Evaluate" }))

    await waitFor(() => expect(notifySuccess).toHaveBeenCalledWith(title, description))
  })

  it.each([
    ["timeout", new TimeoutError(new Request("http://localhost"))],
    [
      "HTTP 503",
      new HTTPError(
        new Response(null, { status: 503 }),
        new Request("http://localhost"),
        {} as ConstructorParameters<typeof HTTPError>[2],
      ),
    ],
  ] as const)("refreshes the list without repeating the evaluation after %s", async (_, error) => {
    const write = vi.fn(() => Promise.reject(error))
    post.mockImplementation((path: string) =>
      path.endsWith("preview") ? json(sharedPreview(3, 0, 3)) : { json: write },
    )
    setup()
    const user = userEvent.setup()
    const dialog = await openDialog(user)
    await within(dialog).findByText("To confirm: 3 (by order received)")
    await user.click(within(dialog).getByRole("button", { name: "Evaluate" }))

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Some applications may have been processed.",
    )
    expect(within(dialog).queryByRole("button", { name: "Evaluate" })).toBeNull()
    get.mockClear()
    await user.click(within(dialog).getByRole("button", { name: "Refresh list" }))

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
    expect(get).toHaveBeenCalledWith("organizer/events/e1/applications", expect.anything())
    expect(write).toHaveBeenCalledTimes(1)
    expect(notifySuccess).not.toHaveBeenCalled()
  })

  it("shows the same totals when the beds are split by gender", async () => {
    post.mockImplementation(() =>
      json({
        selected: breakdown(20, 6, 14),
        confirm: { ...breakdown(8, 4, 4), applications: applicants.slice(0, 2) },
        rest: { ...breakdown(12, 2, 10), applications: applicants.slice(2) },
        freePlaces: { FEMALE: 4, MALE: 4 },
        isShared: false,
      }),
    )
    setup()
    const dialog = await openDialog(userEvent.setup())

    expect(
      await within(dialog).findByText("To confirm: 8 / 20 (by order received)"),
    ).toBeInTheDocument()
    expect(within(dialog).getAllByRole("list")).toHaveLength(2)
    expect(within(dialog).queryByText(/Women|Men/)).toBeNull()
    expect(within(dialog).getByText("Do not fit: 12")).toBeInTheDocument()
  })

  it("keeps the heading and shows the selected count once when none fit", async () => {
    const preview = Promise.withResolvers<ReturnType<typeof sharedPreview>>()
    post.mockImplementation(() => ({ json: () => preview.promise }))
    setup()
    const dialog = await openDialog(userEvent.setup())

    expect(within(dialog).getByRole("heading", { name: "Evaluate" })).toBeVisible()
    expect(within(dialog).getByText("Loading…")).toBeVisible()
    preview.resolve(sharedPreview(0, 3, 0))

    expect(
      await within(dialog).findByText("To confirm: 0 / 3 (by order received)"),
    ).toBeInTheDocument()
    expect(within(dialog).getByRole("heading", { name: "Evaluate" })).toBeVisible()
    expect(within(dialog).getByText("Do not fit")).toBeVisible()
    expect(within(dialog).queryByText("Do not fit: 3")).not.toBeInTheDocument()
    expect(within(dialog).getAllByRole("listitem")).toHaveLength(3)
  })

  it("requires a fresh overflow choice when the preview names change with the same totals", async () => {
    let previews = 0
    post.mockImplementation(
      (path: string, options: { json: { expectedPlan?: { confirm: string[] } } }) => {
        if (path.endsWith("preview")) {
          return json(
            previews++ === 0
              ? sharedPreview(2, 1, 2)
              : sharedPreview(2, 1, 2, applicants.toReversed()),
          )
        }
        if (options.json.expectedPlan?.confirm[0] === "a1") {
          return {
            json: () =>
              Promise.reject(
                Object.assign(new Error("changed"), { code: "EVALUATION_PLAN_CHANGED" }),
              ),
          }
        }
        return json(result({ confirmed: ["a1"], waitlisted: ["a2", "a3"] }))
      },
    )
    setup()
    const user = userEvent.setup()
    const dialog = await openDialog(user)
    await user.click(await within(dialog).findByRole("radio", { name: "Move to waitlist" }))
    await user.click(within(dialog).getByRole("button", { name: "Evaluate" }))

    expect(
      await within(dialog).findByText("The evaluation result changed. Review the updated preview."),
    ).toBeInTheDocument()
    await waitFor(() =>
      expect(
        within(dialog)
          .getAllByRole("list")
          .map((list) =>
            within(list)
              .getAllByRole("listitem")
              .map((item) => item.textContent),
          ),
      ).toEqual([["Jana Test", "Petr Test"], ["Adam Test"]]),
    )
    expect(onFiltersChange).not.toHaveBeenCalled()
    expect(within(dialog).getByRole("radio", { name: "Move to waitlist" })).not.toBeChecked()
    await user.click(within(dialog).getByRole("button", { name: "Evaluate" }))
    expect(within(dialog).getByRole("radiogroup")).toHaveAttribute("aria-invalid", "true")
    expect(lastEvaluation()).toMatchObject({ json: { expectedPlan: { confirm: ["a1", "a2"] } } })
    await user.click(within(dialog).getByRole("radio", { name: "Move to waitlist" }))
    await user.click(within(dialog).getByRole("button", { name: "Evaluate" }))
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
    expect(lastEvaluation()).toEqual({
      json: {
        applicationIds: ["a1", "a2", "a3"],
        expectedPlan: { confirm: ["a3", "a2"], rest: ["a1"] },
        rest: "WAITLIST",
      },
    })
  })

  it("changes nothing when the dialog is cancelled", async () => {
    post.mockImplementation(() => json(sharedPreview(2, 1, 2)))
    setup()
    const user = userEvent.setup()
    const dialog = await openDialog(user)
    await user.click(await within(dialog).findByRole("button", { name: "Cancel" }))
    expect(screen.queryByRole("dialog")).toBeNull()
    expect(post).toHaveBeenCalledTimes(1)
  })
})

describe("Czech evaluation copy", () => {
  afterEach(async () => {
    await act(() => i18n.changeLanguage("en"))
  })

  // The number before the noun is what the noun agrees with.
  const cases = [
    {
      count: 1,
      doneTitle: "Vyhodnocena 1 přihláška",
      confirmed: "1 potvrzená",
      rejected: "1 zamítnutá",
      substitutes: "1 náhradník",
    },
    {
      count: 2,
      doneTitle: "Vyhodnoceny 2 přihlášky",
      confirmed: "2 potvrzené",
      rejected: "2 zamítnuté",
      substitutes: "2 náhradníci",
    },
    {
      count: 5,
      doneTitle: "Vyhodnoceno 5 přihlášek",
      confirmed: "5 potvrzených",
      rejected: "5 zamítnutých",
      substitutes: "5 náhradníků",
    },
    {
      count: 8,
      doneTitle: "Vyhodnoceno 8 přihlášek",
      confirmed: "8 potvrzených",
      rejected: "8 zamítnutých",
      substitutes: "8 náhradníků",
    },
  ]

  it.each(cases)("in Czech for $count", async ({ count, ...expected }) => {
    await act(() => i18n.changeLanguage("cs"))
    const t = i18n.getFixedT("cs", "eventOverview")
    expect(t("bulkEvaluation.doneTitle", { count })).toBe(expected.doneTitle)
    expect(t("bulkEvaluation.doneConfirmed", { count })).toBe(expected.confirmed)
    expect(t("bulkEvaluation.doneRejected", { count })).toBe(expected.rejected)
    expect(t("bulkEvaluation.doneSubstitutes", { count })).toBe(expected.substitutes)
  })

  it("shows the Czech title, summary and choice on screen", async () => {
    post.mockImplementation(() => json(sharedPreview(10, 10, 10)))
    setup()
    const dialog = await openDialog(userEvent.setup())
    await within(dialog).findByText("To confirm: 10 / 20 (by order received)")
    await act(() => i18n.changeLanguage("cs"))
    expect(screen.getByRole("dialog", { name: "Vyhodnotit" })).toBeInTheDocument()
    expect(
      within(dialog).getByText("K potvrzení: 10 / 20 (podle pořadí přijetí)"),
    ).toBeInTheDocument()
    expect(within(dialog).getByText("Nevejdou se: 10")).toBeInTheDocument()
    expect(within(dialog).getByRole("radiogroup", { name: "Co s nimi *" })).toBeInTheDocument()
    expect(
      within(dialog).getByRole("radio", { name: "Zařadit mezi náhradníky" }),
    ).toBeInTheDocument()
    expect(within(dialog).getByRole("radio", { name: "Zamítnout" })).toBeInTheDocument()
  })
})
