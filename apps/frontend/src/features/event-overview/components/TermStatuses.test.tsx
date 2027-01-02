import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { i18n } from "@/i18n"
import { NO_OPTIONAL_MODULES } from "@/lib/event-modules"
import { notify } from "@/lib/notify"
import { applicationKeys, eventKeys } from "@/lib/queryKeys"
import { apiError } from "@/test/api-error"
import { footerButtonNames } from "@/test/dialog-footer"

import type { PaymentApplication } from "@/features/event-overview/api/payments"
import { overviewKeys } from "@/features/event-overview/api/queryKeys"
import { termStatusesQueryOptions } from "@/features/event-overview/api/termStatus"
import { TermStatuses } from "@/features/event-overview/components/TermStatuses"

const { get, patch, post, put } = vi.hoisted(() => ({
  get: vi.fn(),
  patch: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
}))
vi.mock("@/lib/api-client", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  api: { get, patch, post, put },
}))

const term = (overrides: object = {}) => ({
  termId: "t1",
  name: "T1",
  startsOn: "2027-07-12",
  endsOn: "2027-07-18",
  status: "WAITLISTED",
  priceCzk: 6900,
  owedCzk: 1000,
  capacity: 50,
  debtCzk: 0,
  confirmationExceedsCapacity: false,
  confirmationNextOccupied: 49,
  confirmationCapacity: 50,
  confirmationOccupied: 48,
  confirmationDueCzk: 6900,
  occupied: 48,
  waitlistPosition: null,
  allowedStatuses: ["CONFIRMED", "CANCELLED"],
  history: [],
  substituteRecords: [],
  ...overrides,
})

/** The API marks the current term as selected. */
const currentOption = {
  id: "t1",
  name: null,
  startsOn: "2027-07-12",
  endsOn: "2027-07-18",
  selected: true,
  canAdd: false,
}

function TermStatusesUnderTest({ application }: { application?: object }) {
  const query = useQuery(termStatusesQueryOptions("a1"))
  return (
    <TermStatuses
      applicationId="a1"
      query={query}
      application={application as PaymentApplication | undefined}
    />
  )
}

/** The ⋯ menu of the first term, or of the one named. */
async function openMenu(
  user: ReturnType<typeof userEvent.setup>,
  name = /^More actions|^Další akce/,
) {
  const [trigger] = await screen.findAllByRole("button", { name })
  await user.click(trigger!)
  return screen.findByRole("menu")
}

const menuItems = () => screen.getAllByRole("menuitem").map((item) => item.textContent)

async function openChangeStatus(user: ReturnType<typeof userEvent.setup>) {
  await openMenu(user)
  await user.click(screen.getByRole("menuitem", { name: "Change status" }))
}

function setup(hasPayments = true, application?: object) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  if (!hasPayments) client.setQueryData(eventKeys.detail(""), { modules: NO_OPTIONAL_MODULES })
  const transportKey = applicationKeys.transport("a1", "organizer")
  client.setQueryData(transportKey, [])
  render(
    <QueryClientProvider client={client}>
      <TermStatusesUnderTest application={application} />
    </QueryClientProvider>,
  )
  return { client, transportKey }
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe("TermStatuses", () => {
  it("shows the server position for each waitlisted term only", async () => {
    get.mockReturnValue({
      json: () =>
        Promise.resolve([
          term({ waitlistPosition: 2 }),
          term({ termId: "t2", name: "T2", waitlistPosition: 5 }),
          ...["CONFIRMED", "CANCELLED", "TO_EVALUATE", "ARCHIVED"].map((status, index) =>
            term({
              termId: `other${index}`,
              name: status,
              status,
              waitlistPosition: 9,
              allowedStatuses: [],
            }),
          ),
          term({ termId: "missing", name: "Missing position" }),
        ]),
    })
    setup()
    expect(await screen.findByText("#2 on the waitlist")).toBeVisible()
    expect(screen.getByText("#5 on the waitlist")).toBeVisible()
    expect(screen.queryByText("#9 on the waitlist")).not.toBeInTheDocument()
    expect(screen.getAllByText(/on the waitlist$/)).toHaveLength(2)
    expect(screen.queryByText(/Occupancy:/)).not.toBeInTheDocument()
    expect(screen.getByText(/^Price: .* · Debt:/)).toBeVisible()
    expect(screen.getAllByText(/^Debt:/)).toHaveLength(5)
  })

  it("keeps the waitlist position and confirmed price when payments are off", async () => {
    get.mockReturnValue({
      json: () =>
        Promise.resolve([
          term({ waitlistPosition: 2 }),
          term({ termId: "t2", status: "CONFIRMED" }),
          term({ termId: "t3", status: "TO_EVALUATE" }),
        ]),
    })
    setup(false)
    expect(await screen.findByText("#2 on the waitlist")).toBeVisible()
    expect(screen.getByText(/^Price:/)).toBeVisible()
    expect(screen.queryByText(/Occupancy:|Debt:|Paid:/)).not.toBeInTheDocument()
  })

  it("localizes the waitlist position in Czech", async () => {
    await i18n.changeLanguage("cs")
    try {
      get.mockReturnValue({ json: () => Promise.resolve([term({ waitlistPosition: 2 })]) })
      setup()
      expect(await screen.findByText("2. v pořadníku")).toBeVisible()
      expect(screen.queryByText(/Obsazenost:/)).not.toBeInTheDocument()
    } finally {
      await i18n.changeLanguage("en")
    }
  })

  it("keeps manual creation out of the term status card", async () => {
    get.mockReturnValue({
      json: () =>
        Promise.resolve([
          term({
            history: [
              {
                id: "c0",
                kind: "CREATED_BY_ORGANIZER",
                fromStatus: "WAITLISTED",
                toStatus: "WAITLISTED",
                changedByName: "Eva",
                changedAt: "2027-03-10T12:00:00Z",
              },
            ],
          }),
        ]),
    })
    setup()

    const card = await screen.findByRole("region", { name: "Terms" })
    expect(within(card).getByText("Waitlisted")).toBeVisible()
    expect(within(card).queryByText(/Added by organiser/)).not.toBeInTheDocument()
  })

  it("offers only the changes the server allows for a cancelled term", async () => {
    get.mockReturnValue({
      json: () =>
        Promise.resolve([
          term({
            status: "CANCELLED",
            allowedStatuses: [],
            history: [
              {
                id: "c1",
                kind: "STATUS_CHANGED",
                fromStatus: "CONFIRMED",
                toStatus: "CANCELLED",
                changedByName: "Eva",
                changedAt: "2027-03-10T12:00:00Z",
              },
            ],
          }),
        ]),
    })
    setup()

    expect(await screen.findByText("Cancelled")).toBeVisible()
    expect(screen.queryByRole("button", { name: /^More actions/ })).not.toBeInTheDocument()
  })

  it("keeps the term actions in a named ⋯ menu, withdrawal last and separated", async () => {
    get.mockImplementation((path: string) => ({
      json: () =>
        Promise.resolve(
          path.endsWith("/terms")
            ? [term()]
            : [
                currentOption,
                {
                  id: "candidate",
                  name: null,
                  startsOn: "2027-07-19",
                  endsOn: "2027-07-25",
                  selected: false,
                  canAdd: true,
                },
              ],
        ),
    }))
    setup()
    const user = userEvent.setup()

    const row = await screen.findByRole("listitem")
    const trigger = within(row).getByRole("button", { name: "More actions: T1" })
    expect(trigger).toHaveAttribute("data-size", "icon-sm")
    const menu = await openMenu(user)
    expect(menuItems()).toEqual(["Change status", "Change term", "Withdraw"])
    expect(within(menu).getByRole("separator")).toBeInTheDocument()
    expect(within(menu).getByRole("menuitem", { name: "Withdraw" })).toHaveAttribute(
      "data-variant",
      "destructive",
    )
  })

  it("offers no swap of a just restored term until its options arrive", async () => {
    let isReloaded = false
    get.mockImplementation((path: string) => ({
      json: () =>
        Promise.resolve(
          path.endsWith("/terms")
            ? [term({ status: "CONFIRMED", allowedStatuses: ["CANCELLED"] })]
            : [
                isReloaded ? currentOption : { ...currentOption, selected: false, canAdd: true },
                { ...currentOption, id: "t2", selected: false, canAdd: true },
              ],
        ),
    }))
    const { client } = setup()
    const user = userEvent.setup()
    await waitFor(() => expect(client.isFetching()).toBe(0))
    await openMenu(user)
    expect(menuItems()).not.toContain("Change term")

    isReloaded = true
    await client.invalidateQueries()
    expect(await screen.findByRole("menuitem", { name: "Change term" })).toBeVisible()
  })

  it.each([true, false])(
    "offers Record payment next to the menu only with the Payments module (%s)",
    async (hasPayments) => {
      get.mockReturnValue({ json: () => Promise.resolve([term({ status: "CONFIRMED" })]) })
      setup(hasPayments, {
        eventId: "",
        terms: [{ termId: "t1", status: "CONFIRMED", paidCzk: 0 }],
      })
      const row = await screen.findByRole("listitem")
      expect(within(row).queryAllByRole("button", { name: "Record payment" })).toHaveLength(
        hasPayments ? 1 : 0,
      )
      expect(within(row).getByRole("button", { name: /^More actions/ })).toBeVisible()
    },
  )

  it("shows no menu for an archived term", async () => {
    get.mockReturnValue({
      json: () => Promise.resolve([term({ status: "ARCHIVED", allowedStatuses: [] })]),
    })
    setup()
    expect(await screen.findByText("Archived")).toBeVisible()
    expect(screen.queryByRole("button", { name: /^More actions/ })).not.toBeInTheDocument()
  })

  it.each(["Change status", "Change term", "Withdraw"])(
    "gives the focus back to the ⋯ button after the %s dialog",
    async (action) => {
      get.mockImplementation((path: string) => ({
        json: () =>
          path.endsWith("/terms")
            ? Promise.resolve([term()])
            : path.endsWith("change-options")
              ? Promise.resolve([
                  currentOption,
                  {
                    id: "candidate",
                    name: null,
                    startsOn: "2027-07-19",
                    endsOn: "2027-07-25",
                    selected: false,
                    canAdd: true,
                  },
                ])
              : new Promise<never>(() => undefined),
      }))
      setup()
      const user = userEvent.setup()
      await openMenu(user)
      await user.click(screen.getByRole("menuitem", { name: action }))
      expect(await screen.findByRole("dialog")).toBeVisible()
      await user.keyboard("{Escape}")

      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
      await waitFor(() =>
        expect(screen.getByRole("button", { name: "More actions: T1" })).toHaveFocus(),
      )
    },
  )

  it("returns the focus to the term's ⋯ once a withdrawal is reloaded", async () => {
    let isWithdrawn = false
    const option = { id: "t1", name: null, startsOn: "2027-07-12", endsOn: "2027-07-18" }
    const preview = {
      terms: [
        {
          termId: "t1",
          status: "CONFIRMED",
          isWithdrawn: true,
          hasFinancialImpact: false,
          paidCzk: 0,
          debtCzk: 0,
          overpaymentCzk: 0,
          substitute: null,
        },
      ],
      overpaymentCzk: 0,
    }
    get.mockImplementation((path: string) => ({
      json: async () => {
        if (path.endsWith("/terms")) {
          return [
            isWithdrawn
              ? term({ status: "CANCELLED", allowedStatuses: [] })
              : term({ status: "CONFIRMED", allowedStatuses: ["CANCELLED"] }),
          ]
        }
        if (path.endsWith("withdraw-preview")) return preview
        if (!path.endsWith("change-options")) return new Promise<never>(() => undefined)
        // The options arrive after the terms: until then the cancelled term offers nothing.
        if (isWithdrawn) await new Promise((resolve) => setTimeout(resolve, 100))
        return [{ ...option, selected: !isWithdrawn, canAdd: isWithdrawn }]
      },
    }))
    post.mockImplementation(() => {
      isWithdrawn = true
      return {
        json: () => Promise.resolve({ changedAt: "2027-01-01T00:00:00Z", changedByName: null }),
      }
    })
    setup()
    const user = userEvent.setup()
    await openMenu(user)
    await user.click(screen.getByRole("menuitem", { name: "Withdraw" }))
    const dialog = await screen.findByRole("dialog")
    await user.click(await within(dialog).findByRole("button", { name: "Withdraw participant" }))

    await waitFor(() =>
      expect(screen.getByRole("button", { name: "More actions: T1" })).toHaveFocus(),
    )
  })

  it("confirms a waitlisted application after the dialog", async () => {
    get.mockReturnValue({ json: () => Promise.resolve([term()]) })
    patch.mockResolvedValue(undefined)
    const { client, transportKey } = setup()
    const user = userEvent.setup()

    await openChangeStatus(user)
    expect(screen.getByText(/Occupancy: 48\/50 → 49\/50 · Amount due: CZK/)).toBeVisible()
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Save status" }),
    )

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    await waitFor(() => expect(client.getQueryState(transportKey)?.isInvalidated).toBe(true))
    expect(patch).toHaveBeenCalledWith("organizer/applications/a1/terms/t1/status", {
      json: { status: "CONFIRMED" },
    })
  })

  it("warns when the capacity would be exceeded and confirms knowingly on the second click", async () => {
    get.mockReturnValue({ json: () => Promise.resolve([term()]) })
    patch.mockRejectedValueOnce(apiError("CAPACITY_EXCEEDED"))
    patch.mockResolvedValueOnce(undefined)
    setup()
    const user = userEvent.setup()

    await openChangeStatus(user)
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Save status" }),
    )

    expect(await screen.findByText("Confirmation will exceed capacity.")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Save status" })).toBeDisabled()
    await user.click(
      screen.getByRole("checkbox", { name: "I knowingly confirm the application over capacity." }),
    )
    await user.click(screen.getByRole("button", { name: "Save status" }))

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    expect(patch).toHaveBeenLastCalledWith("organizer/applications/a1/terms/t1/status", {
      json: { status: "CONFIRMED", confirmOverCapacity: true },
    })
  })

  it("withdraws only active terms from an application with archived history", async () => {
    const user = userEvent.setup()
    get.mockImplementation((path: string) => ({
      json: () =>
        path.endsWith("/terms")
          ? Promise.resolve([
              term({ termId: "archived", status: "ARCHIVED", allowedStatuses: [] }),
              term({ status: "CONFIRMED", allowedStatuses: ["CANCELLED"] }),
              term({ termId: "t2" }),
            ])
          : path.endsWith("withdraw-preview")
            ? Promise.resolve({ terms: [], overpaymentCzk: 0 })
            : path.endsWith("change-options")
              ? Promise.resolve([
                  currentOption,
                  {
                    id: "candidate",
                    name: null,
                    startsOn: "2027-07-19",
                    endsOn: "2027-07-25",
                    selected: false,
                    canAdd: true,
                  },
                ])
              : new Promise<never>(() => undefined),
    }))
    setup()
    expect(await screen.findByText("Archived")).toBeVisible()
    // The archived term has no menu.
    expect(await screen.findAllByRole("button", { name: /^More actions/ })).toHaveLength(2)
    await openMenu(user)
    expect(menuItems()).toContain("Change term")
    await user.keyboard("{Escape}")
    const whole = screen.getByRole("button", { name: "Withdraw the whole application" })
    // A 44 px target on a phone, as the neighbouring „Add term“.
    expect(whole).toHaveAttribute("data-size", "lg")
    await user.click(whole)
    await waitFor(() =>
      expect(get).toHaveBeenCalledWith("organizer/applications/a1/terms/withdraw-preview", {
        searchParams: { termIds: "t1,t2" },
      }),
    )
  })

  // D-226: the organizer withdraws also from a term that holds no bed yet.
  it.each([
    ["en", "WAITLISTED", "Withdraw", "Change status"],
    ["cs", "WAITLISTED", "Odhlásit", "Změnit stav"],
    ["en", "TO_EVALUATE", "Withdraw", "Change status"],
    ["cs", "TO_EVALUATE", "Odhlásit", "Změnit stav"],
  ])(
    "offers withdrawal next to the status change without any confirmed term (%s, %s)",
    async (language, status, withdraw, change) => {
      await i18n.changeLanguage(language)
      try {
        const user = userEvent.setup()
        get.mockImplementation((path: string) => ({
          json: () =>
            path.endsWith("/terms")
              ? Promise.resolve([term({ status })])
              : new Promise<never>(() => undefined),
        }))
        setup()

        await openMenu(user)
        expect(screen.getByRole("menuitem", { name: change })).toBeVisible()
        await user.click(screen.getByRole("menuitem", { name: withdraw }))
        await waitFor(() =>
          expect(get).toHaveBeenCalledWith("organizer/applications/a1/terms/withdraw-preview", {
            searchParams: { termIds: "t1" },
          }),
        )
      } finally {
        await i18n.changeLanguage("en")
      }
    },
  )

  const option = (id: string, isSelected: boolean) => ({
    id,
    name: null,
    startsOn: "2027-07-12",
    endsOn: "2027-07-18",
    selected: isSelected,
    canAdd: !isSelected,
  })
  const trigger = (name = "T1") => screen.getByRole("button", { name: `More actions: ${name}` })
  const cancelled = term({ status: "CANCELLED", allowedStatuses: [] })

  const added = {
    termId: "t2",
    priceCzk: 6900,
    paidCzk: 0,
    toPayCzk: 6900,
    overpaymentCzk: 0,
    fits: true,
    genderCapacity: 50,
    genderFree: 2,
  }
  const preview = {
    gender: "MALE",
    newPriceCzk: 6900,
    amountToPayCzk: 6900,
    overpaymentCzk: 0,
    added: [added],
    removed: [{ termId: "t1", paidCzk: 0, overpaymentCzk: 0 }],
  }
  const saved = { changed: true, changedAt: "2027-01-01T00:00:00Z", changedByName: null }

  async function pickTerm(user: ReturnType<typeof userEvent.setup>) {
    const dialog = await screen.findByRole("dialog")
    await user.click(within(dialog).getByRole("combobox"))
    // The only term on offer besides the current one.
    await user.click(await screen.findByRole("option"))
    return dialog
  }

  /**
   * `/terms` answers `after` and the options `options(true)` once the returned function ran; one of
   * the two reloads arrives late, by default the options, so the row is without a menu for a while.
   */
  function reloading(
    before: object[],
    after: object[],
    options: (isAfter: boolean) => object[],
    late: "terms" | "change-options" = "change-options",
  ) {
    let isAfter = false
    get.mockImplementation((path: string) => ({
      json: async () => {
        if (path.endsWith("change-preview")) return preview
        if (!path.endsWith("/terms") && !path.endsWith("change-options")) {
          return new Promise<never>(() => undefined)
        }
        if (isAfter && path.endsWith(late)) await new Promise((resolve) => setTimeout(resolve, 100))
        if (path.endsWith("/terms")) return isAfter ? after : before
        return options(isAfter)
      },
    }))
    return () => {
      isAfter = true
    }
  }

  it("ends a term change when the term being swapped is withdrawn meanwhile", async () => {
    const withdraw = reloading(
      [term({ status: "CONFIRMED", allowedStatuses: [] })],
      [cancelled],
      (isAfter) => [option("t1", !isAfter), option("t2", false)],
    )
    const { client } = setup()
    const user = userEvent.setup()
    await openMenu(user)
    await user.click(screen.getByRole("menuitem", { name: "Change term" }))
    expect(await screen.findByRole("dialog")).toBeVisible()

    withdraw()
    await client.invalidateQueries()

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    await waitFor(() => expect(trigger()).toHaveFocus())
  })

  async function openTermChange(user: ReturnType<typeof userEvent.setup>, name = "Change term") {
    await openMenu(user)
    await user.click(screen.getByRole("menuitem", { name }))
    return screen.findByRole("dialog")
  }
  const card = () => screen.getByRole("list").parentElement
  const confirmed = term({ status: "CONFIRMED", allowedStatuses: [] })

  async function startRestoration(secondStatus: "CANCELLED" | "CONFIRMED") {
    const second = term({ termId: "t2", name: "T2", status: secondStatus, allowedStatuses: [] })
    const options = Promise.withResolvers<void>()
    let isRestored = false
    get.mockImplementation((path: string, params?: { searchParams: { termIds: string } }) => ({
      json: async () => {
        if (path.endsWith("/terms")) return [isRestored ? confirmed : cancelled, second]
        if (path.endsWith("change-options")) {
          if (isRestored) await options.promise
          return [option("t1", isRestored), option("t2", secondStatus === "CONFIRMED")]
        }
        if (path.endsWith("change-preview")) {
          const termId = params?.searchParams.termIds
          return {
            ...preview,
            added: [{ ...added, termId, fits: false, genderFree: 0 }],
            removed: [],
          }
        }
        return { terms: [], overpaymentCzk: 0 }
      },
    }))
    const { client } = setup()
    const user = userEvent.setup()
    await openMenu(user, /More actions: T1/)
    await user.click(screen.getByRole("menuitem", { name: "Restore term" }))
    const first = await screen.findByRole("dialog")
    await user.click(await within(first).findByRole("checkbox"))

    const reload = async () => {
      isRestored = true
      const pending = client.invalidateQueries()
      await waitFor(() => expect(first).not.toBeInTheDocument())
      return async () => {
        options.resolve()
        await pending
        await screen.findByRole("button", { name: "More actions: T1", hidden: true })
      }
    }
    const openSecond = async (action: string) => {
      await openMenu(user, /More actions: T2/)
      await user.click(screen.getByRole("menuitem", { name: action }))
      return screen.findByRole("dialog")
    }
    return { client, user, first, reload, openSecond }
  }

  it("requires separate capacity consent when restoring another full term during a reload", async () => {
    const { user, reload, openSecond } = await startRestoration("CANCELLED")
    const finishReload = await reload()
    const dialog = await openSecond("Restore term")
    const consent = await within(dialog).findByRole("checkbox")
    await finishReload()

    expect(consent).not.toBeChecked()
    await user.click(within(dialog).getByRole("button", { name: "Restore term" }))
    expect(consent).toHaveAttribute("aria-invalid", "true")
    expect(put).not.toHaveBeenCalled()
  })

  it("returns focus to the second menu after the previous restoration loses its offer", async () => {
    const { user, reload, openSecond } = await startRestoration("CONFIRMED")
    const finishReload = await reload()
    await openSecond("Withdraw")
    await finishReload()
    await user.keyboard("{Escape}")

    await waitFor(() => expect(trigger("T2")).toHaveFocus())
  })

  it("keeps the second restoration open when the first write finishes late", async () => {
    const success = vi.spyOn(notify, "success")
    const write = Promise.withResolvers<typeof saved>()
    put.mockReturnValue({ json: () => write.promise })
    const { client, user, first, reload, openSecond } = await startRestoration("CANCELLED")
    await user.click(within(first).getByRole("button", { name: "Restore term" }))
    await waitFor(() =>
      expect(put).toHaveBeenCalledWith("organizer/applications/a1/terms", {
        json: { termIds: ["t1"], confirmOverCapacity: true, addOnly: true },
      }),
    )
    const finishReload = await reload()
    await finishReload()
    const second = await openSecond("Restore term")
    write.resolve(saved)
    await waitFor(() => expect(client.isMutating()).toBe(0))

    expect(put).toHaveBeenCalledOnce()
    expect(success).not.toHaveBeenCalled()
    success.mockRestore()
    expect(second).toBeVisible()
    expect(within(second).getByRole("checkbox")).not.toBeChecked()
    await user.keyboard("{Escape}")
    await waitFor(() => expect(trigger("T2")).toHaveFocus())
  })

  it("shows the reloaded dates of the term being swapped", async () => {
    const move = reloading(
      [confirmed],
      [{ ...confirmed, name: "Moved", startsOn: "2027-07-14" }],
      () => [option("t1", true), option("t2", false)],
    )
    const { client } = setup()
    const dialog = await openTermChange(userEvent.setup())

    move()
    await client.invalidateQueries()

    expect(await within(dialog).findByText(/^Moved/)).toHaveTextContent(/14/)
  })

  it.each([
    ["Change term", "the swapped term is archived", confirmed, "ARCHIVED"],
    ["Restore term", "the cancelled term is restored elsewhere", cancelled, "CONFIRMED"],
  ])("ends „%s“ when %s", async (action, _, before, status) => {
    // The options still offer the same: only `/terms` tells that the source is gone.
    const move = reloading([before], [{ ...before, status }], () => [
      option("t1", action === "Change term"),
      option("t2", false),
      ...(action === "Restore term" ? [] : [option("t3", false)]),
    ])
    const { client } = setup()
    const user = userEvent.setup()
    await openTermChange(user, action)

    move()
    await client.invalidateQueries()

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    await waitFor(() => expect(status === "ARCHIVED" ? card() : trigger()).toHaveFocus())
  })

  it.each(["terms", "change-options"] as const)(
    "moves the focus to the card when a lost term change leaves no menu, %s arriving late",
    async (late) => {
      // Cancelled by someone else and not offered for restoration: the row ends up without a menu.
      const withdraw = reloading(
        [confirmed],
        [cancelled],
        (isAfter) => [{ ...option("t1", !isAfter), canAdd: false }, option("t2", false)],
        late,
      )
      const { client } = setup()
      await openTermChange(userEvent.setup())

      withdraw()
      await client.invalidateQueries()

      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
      await waitFor(() => expect(card()).toHaveFocus())
      expect(screen.queryByRole("button", { name: "More actions: T1" })).not.toBeInTheDocument()
    },
  )

  it.each(["Change term", "Change status", "Withdraw"])(
    "keeps „%s“ closed after a failed reload and its retry",
    async (action) => {
      let isFailing = false
      get.mockImplementation((path: string) => ({
        json: () =>
          path.endsWith("/terms")
            ? isFailing
              ? Promise.reject(new Error("offline"))
              : Promise.resolve([term()])
            : path.endsWith("change-options")
              ? Promise.resolve([option("t1", true), option("t2", false)])
              : new Promise<never>(() => undefined),
      }))
      const { client } = setup()
      const user = userEvent.setup()
      await openMenu(user)
      await user.click(screen.getByRole("menuitem", { name: action }))
      expect(await screen.findByRole("dialog")).toBeVisible()

      isFailing = true
      // Only `/terms`: the withdrawal preview above never answers.
      await client.invalidateQueries({ queryKey: overviewKeys.termStatuses("a1") })
      const retry = await screen.findByRole("button", { name: "Try again" })
      isFailing = false
      await user.click(retry)

      expect(await screen.findByRole("button", { name: "More actions: T1" })).toBeVisible()
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    },
  )

  it("keeps the edited refund amount when reloading the terms fails", async () => {
    let isFailing = false
    get.mockImplementation((path: string) => ({
      json: () => {
        if (!path.endsWith("/terms")) return Promise.resolve([])
        if (isFailing) return Promise.reject(new Error("offline"))
        return Promise.resolve([confirmed])
      },
    }))
    const { client } = setup(true, {
      id: "a1",
      eventId: "",
      terms: [{ ...confirmed, paidCzk: 7400, dueCzk: 6900, owedCzk: -500, refundableCzk: 500 }],
      refundableTermId: "t1",
    })
    const user = userEvent.setup()
    await user.click(await screen.findByRole("button", { name: "Record payment" }))
    await user.click(screen.getByRole("radio", { name: "Refund" }))
    const amount = screen.getByLabelText("Amount *")
    await user.clear(amount)
    await user.type(amount, "35")

    isFailing = true
    await client.invalidateQueries({ queryKey: overviewKeys.termStatuses("a1") })
    await waitFor(() =>
      expect(client.getQueryState(overviewKeys.termStatuses("a1"))?.status).toBe("error"),
    )
    await user.type(amount, "0")
    expect(screen.getByLabelText("Amount *")).toHaveValue("350")
  })

  it("returns the focus to the term's ⋯ once a term change is reloaded", async () => {
    const swap = reloading(
      [term({ status: "CONFIRMED", allowedStatuses: [] })],
      [cancelled, term({ termId: "t2", name: "T2", status: "CONFIRMED", allowedStatuses: [] })],
      (isAfter) => [option("t1", !isAfter), option("t2", isAfter)],
    )
    put.mockImplementation(() => {
      swap()
      return { json: () => Promise.resolve(saved) }
    })
    setup()
    const user = userEvent.setup()
    await openMenu(user)
    await user.click(screen.getByRole("menuitem", { name: "Change term" }))
    const dialog = await pickTerm(user)
    const submit = within(dialog).getByRole("button", { name: "Confirm the term change" })
    await waitFor(() => expect(submit).toBeEnabled())
    await user.click(submit)

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    await waitFor(() => expect(trigger()).toHaveFocus())
  })

  it("moves the focus to the card when adding the last term removes Add term", async () => {
    const add = reloading([term()], [term(), term({ termId: "t2", name: "T2" })], (isAfter) => [
      option("t1", true),
      option("t2", isAfter),
    ])
    put.mockImplementation(() => {
      add()
      return { json: () => Promise.resolve(saved) }
    })
    setup()
    const user = userEvent.setup()
    await user.click(await screen.findByRole("button", { name: "Add term" }))
    const dialog = await pickTerm(user)
    const submit = within(dialog).getByRole("button", { name: "Add term" })
    await waitFor(() => expect(submit).toBeEnabled())
    await user.click(submit)

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    await waitFor(() => expect(screen.getByRole("list").parentElement).toHaveFocus())
  })

  it("returns the focus to the new ⋯ after a cancellation through Change status", async () => {
    const cancel = reloading([term({ allowedStatuses: ["CANCELLED"] })], [cancelled], (isAfter) => [
      option("t1", !isAfter),
    ])
    patch.mockImplementation(() => {
      cancel()
      return Promise.resolve()
    })
    setup()
    const user = userEvent.setup()
    await openChangeStatus(user)
    const dialog = await screen.findByRole("dialog")
    await user.click(within(dialog).getByRole("button", { name: "Cancel participation in term" }))

    await waitFor(() => expect(trigger()).toHaveFocus())
  })

  it("gives the focus back to the whole-application button after its dialog", async () => {
    get.mockImplementation((path: string) => ({
      json: () =>
        path.endsWith("/terms")
          ? Promise.resolve([term(), term({ termId: "t2", name: "T2" })])
          : new Promise<never>(() => undefined),
    }))
    setup()
    const user = userEvent.setup()
    const button = await screen.findByRole("button", { name: "Withdraw the whole application" })
    button.focus()
    await user.keyboard("{Enter}")
    expect(await screen.findByRole("dialog")).toBeVisible()
    await user.keyboard("{Escape}")

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    await waitFor(() => expect(button).toHaveFocus())
  })

  it("offers restoration and no withdrawal for an eligible cancelled term", async () => {
    const cancelled = term({ status: "CANCELLED", allowedStatuses: [] })
    get.mockImplementation((path: string) => ({
      json: () =>
        path.endsWith("/terms")
          ? Promise.resolve([cancelled])
          : Promise.resolve([
              {
                id: cancelled.termId,
                name: cancelled.name,
                startsOn: cancelled.startsOn,
                endsOn: cancelled.endsOn,
                selected: false,
                canAdd: true,
              },
            ]),
    }))
    setup()

    await openMenu(userEvent.setup())
    expect(menuItems()).toEqual(["Restore term"])
    expect(screen.queryByRole("separator")).not.toBeInTheDocument()
  })

  it("omits restoration for a cancelled term absent from the available options", async () => {
    get.mockImplementation((path: string) => ({
      json: () =>
        Promise.resolve(
          path.endsWith("/terms") ? [term({ status: "CANCELLED", allowedStatuses: [] })] : [],
        ),
    }))
    setup()
    expect(await screen.findByText("Cancelled")).toBeVisible()
    expect(screen.queryByRole("button", { name: /^More actions/ })).not.toBeInTheDocument()
  })
})

describe("designed status states", () => {
  it("shows the empty state", async () => {
    get.mockReturnValue({ json: () => Promise.resolve([]) })
    setup()
    expect(await screen.findByText("No terms selected")).toBeVisible()
    expect(screen.getByText("No term has been selected yet.")).toBeVisible()
  })
  it.each([0, -500])("does not offer waitlisting a paid confirmed term (%s)", async (owedCzk) => {
    get.mockReturnValue({
      json: () =>
        Promise.resolve([
          term({ status: "CONFIRMED", owedCzk, allowedStatuses: ["WAITLISTED", "CANCELLED"] }),
        ]),
    })
    setup()
    expect(await screen.findByText("Confirmed and paid")).toBeVisible()
    await openMenu(userEvent.setup())
    expect(menuItems()).not.toContain("Change status")
    expect(menuItems()).toContain("Withdraw")
  })
  it.each([
    { name: "free term", priceCzk: 0, owedCzk: 0 },
    { name: "retained payment covering the price", priceCzk: 6900, owedCzk: -6900 },
  ])("labels confirmation as paid for $name", async ({ priceCzk, owedCzk }) => {
    get.mockReturnValue({
      json: () => Promise.resolve([term({ priceCzk, owedCzk, confirmationDueCzk: 0 })]),
    })
    patch.mockResolvedValue(undefined)
    setup()
    const user = userEvent.setup()
    await openChangeStatus(user)
    expect(screen.getByRole("combobox")).toHaveTextContent("Confirmed and paid")
    await user.click(screen.getByRole("button", { name: "Save status" }))
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    expect(patch).toHaveBeenCalledWith("organizer/applications/a1/terms/t1/status", {
      json: { status: "CONFIRMED" },
    })
  })
  it("puts Cancel before the main action in the cancel-participant dialog, without the change notice (#699, #757)", async () => {
    get.mockReturnValue({ json: () => Promise.resolve([term({ allowedStatuses: ["CANCELLED"] })]) })
    setup()
    const user = userEvent.setup()
    await openChangeStatus(user)
    expect(footerButtonNames()).toEqual(["Cancel", "Cancel participation in term"])
    expect(screen.queryByText(/recorded automatically/)).not.toBeInTheDocument()
  })
  it("cancels a waitlisted term through the status endpoint", async () => {
    get.mockReturnValue({ json: () => Promise.resolve([term({ allowedStatuses: ["CANCELLED"] })]) })
    patch.mockResolvedValue(undefined)
    setup()
    const user = userEvent.setup()
    await openChangeStatus(user)
    await user.click(screen.getByRole("button", { name: "Cancel participation in term" }))
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    expect(patch).toHaveBeenCalledWith("organizer/applications/a1/terms/t1/status", {
      json: { status: "CANCELLED" },
    })
  })
  it("uses the server's capacity decision before the first save", async () => {
    get.mockReturnValue({
      json: () =>
        Promise.resolve([
          term({
            confirmationExceedsCapacity: true,
            confirmationOccupied: 50,
            confirmationNextOccupied: 51,
          }),
        ]),
    })
    patch.mockResolvedValue(undefined)
    setup()
    const user = userEvent.setup()
    await openChangeStatus(user)
    // A phone gets a compact card, not a screen-high sheet with empty space.
    expect(screen.getByRole("dialog")).not.toHaveClass("max-sm:h-dvh")
    expect(screen.getByRole("button", { name: "Save status" })).toBeDisabled()
    expect(patch).not.toHaveBeenCalled()
    expect(screen.getByText(/Occupancy: 50 \/ 50 → 51 \/ 50/)).toBeVisible()
    await user.click(
      screen.getByRole("checkbox", { name: "I knowingly confirm the application over capacity." }),
    )
    await user.click(screen.getByRole("button", { name: "Save status" }))
    await waitFor(() =>
      expect(patch).toHaveBeenCalledWith("organizer/applications/a1/terms/t1/status", {
        json: { status: "CONFIRMED", confirmOverCapacity: true },
      }),
    )
  })
  it.each([
    ["WAITLISTED", false],
    ["TO_EVALUATE", true],
    ["CONFIRMED", true],
  ] as const)("fills the phone screen for %s: %s", async (status, isFullScreen) => {
    const allowedStatuses = ["WAITLISTED", "CONFIRMED", "CANCELLED"]
    get.mockReturnValue({
      json: () => Promise.resolve([term({ status, owedCzk: 500, allowedStatuses })]),
    })
    setup()
    await openChangeStatus(userEvent.setup())
    expect(screen.getByRole("dialog").classList.contains("max-sm:h-dvh")).toBe(isFullScreen)
  })
  it("keeps the selected state after an error and allows retry", async () => {
    get.mockReturnValue({ json: () => Promise.resolve([term()]) })
    patch.mockRejectedValueOnce(new Error("private server detail"))
    patch.mockResolvedValueOnce(undefined)
    setup()
    const user = userEvent.setup()
    await openChangeStatus(user)
    await user.click(screen.getByRole("button", { name: "Save status" }))
    expect(await screen.findByText("The change was not saved")).toBeVisible()
    expect(screen.queryByText("private server detail")).not.toBeInTheDocument()
    expect(screen.getByRole("combobox")).toHaveTextContent("Confirmed with balance due")
    await user.click(screen.getByRole("button", { name: "Try again" }))
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
  })
  it("disables the selection and shows saving while submitting", async () => {
    get.mockReturnValue({ json: () => Promise.resolve([term()]) })
    let resolve!: () => void
    patch.mockReturnValue(
      new Promise<void>((done) => {
        resolve = done
      }),
    )
    setup()
    const user = userEvent.setup()
    await openChangeStatus(user)
    await user.click(screen.getByRole("button", { name: "Save status" }))
    expect(await screen.findByRole("button", { name: "Saving…" })).toBeDisabled()
    expect(screen.getByRole("combobox")).toBeDisabled()
    resolve()
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
  })
})
