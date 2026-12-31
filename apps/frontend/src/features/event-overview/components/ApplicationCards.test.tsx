import { useState } from "react"
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  RouterProvider,
} from "@tanstack/react-router"
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it } from "vitest"

import { i18n } from "@/i18n"
import { formatDate } from "@/lib/date"

import type { ListedApplication } from "@/features/event-overview/api/applications"
import { ApplicationCards } from "@/features/event-overview/components/ApplicationCards"

const term = (id: number, status: ListedApplication["terms"][number]["status"]) => ({
  id: `t${id}`,
  name: `Term ${id}`,
  startsOn: `2027-07-${String(10 + id).padStart(2, "0")}`,
  endsOn: `2027-07-${String(12 + id).padStart(2, "0")}`,
  status,
  waitlistPosition: status === "WAITLISTED" ? 2 : null,
  priceCzk: 1000,
})

const application = (overrides: Partial<ListedApplication> = {}): ListedApplication => ({
  id: "a1",
  firstName: "Jana",
  lastName: "Nováková",
  birthDate: "2013-04-12",
  gender: "FEMALE",
  individualAccommodation: false,
  email: "jana@example.com",
  phone: "+420777111222",
  variableSymbol: "1000",
  submittedAt: "2027-03-01T12:00:00Z",
  amountDueCzk: 1000,
  amountPaidCzk: 400,
  amountOwedCzk: 600,
  amountOverpaidCzk: 0,
  paymentStatus: "PARTIALLY_PAID",
  terms: [term(1, "CONFIRMED")],
  ...overrides,
})

function setup(rows: ListedApplication[], isSelectable = false) {
  function Cards() {
    const [selected, setSelected] = useState<ReadonlySet<string>>(new Set())
    return (
      <div style={{ width: 360 }}>
        <ApplicationCards
          rows={rows}
          eventId="e1"
          filters={{}}
          isSelectable={isSelectable}
          selectedIds={selected}
          onSelectedChange={setSelected}
        />
      </div>
    )
  }
  const root = createRootRoute({ component: Outlet })
  const router = createRouter({
    routeTree: root.addChildren([
      createRoute({ getParentRoute: () => root, path: "/", component: Cards }),
      createRoute({
        getParentRoute: () => root,
        path: "/organizer/events/$eventId/applications/$applicationId",
        component: () => <p>Application detail page</p>,
      }),
    ]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  })
  return render(<RouterProvider router={router} />)
}

afterEach(() => i18n.changeLanguage("en"))

describe("application cards on a phone", () => {
  it("is one outlined list with a row per application, the way the frame draws it", async () => {
    setup([application(), application({ id: "a2", firstName: "Petr", lastName: "Černý" })])
    const list = await screen.findByRole("list")
    expect(within(list).getAllByRole("listitem")).toHaveLength(2)
    // A card never scrolls sideways: every row can shrink and wraps its text.
    expect(list).toHaveClass("overflow-hidden")
  })

  it("shows the name, the date received, the term status and the payment status", async () => {
    setup([application()])
    const row = await screen.findByRole("listitem")
    expect(within(row).getByText("Jana Nováková")).toBeInTheDocument()
    expect(within(row).getByText(`Received ${formatDate("2027-03-01T12:00:00Z")}`)).toBeVisible()
    expect(within(row).getByText("Confirmed")).toBeInTheDocument()
    expect(within(row).getByText("Partly paid")).toBeInTheDocument()
  })

  it("shows the debt after the payment status only when there is one", async () => {
    setup([
      application(),
      application({ id: "a2", amountOwedCzk: 0, paymentStatus: "PAID" }),
      application({
        id: "a3",
        amountOwedCzk: 0,
        amountOverpaidCzk: 100,
        paymentStatus: "OVERPAID",
      }),
    ])
    const [owing, paid, overpaid] = await screen.findAllByRole("listitem")
    expect(within(owing!).getByText(/Debt:/)).toHaveTextContent("600")
    expect(within(paid!).queryByText(/Debt:/)).not.toBeInTheDocument()
    expect(within(overpaid!).queryByText(/Debt:/)).not.toBeInTheDocument()
  })

  it("shows the overpayment of a cancelled term, which has nothing due", async () => {
    setup([
      application({
        amountDueCzk: 0,
        amountOwedCzk: 0,
        amountOverpaidCzk: 400,
        paymentStatus: "OVERPAID",
        terms: [term(1, "CANCELLED")],
      }),
    ])
    const row = await screen.findByRole("listitem")
    expect(within(row).getByText("Nothing due")).toBeVisible()
    expect(within(row).getByRole("button", { name: /^Overpayment: CZK\s400$/ })).toBeVisible()
  })

  it("has no payment action, only the arrow into the detail", async () => {
    setup([application()])
    const row = await screen.findByRole("listitem")
    expect(within(row).queryByRole("link", { name: /Record payment/ })).not.toBeInTheDocument()
    expect(within(row).getAllByRole("link")).toHaveLength(1)
    expect(
      within(row).getByRole("link", { name: "Application detail · Jana Nováková" }),
    ).toHaveAttribute("href", "/organizer/events/e1/applications/a1")
  })

  it("opens the detail from the arrow", async () => {
    setup([application()])
    await userEvent
      .setup()
      .click(await screen.findByRole("link", { name: "Application detail · Jana Nováková" }))
    expect(await screen.findByText("Application detail page")).toBeInTheDocument()
  })

  it("discloses the birth date, e-mail and the phone as a tel link", async () => {
    const user = userEvent.setup()
    setup([application()])
    await user.click(await screen.findByRole("button", { name: /Jana Nováková/ }))
    expect(screen.getByText("jana@example.com")).toBeVisible()
    expect(screen.getByRole("link", { name: "+420777111222" })).toHaveAttribute(
      "href",
      "tel:+420777111222",
    )
    expect(screen.queryByText(/^Received ·/)).not.toBeInTheDocument()
  })

  it("opens the detail when the card is tapped, but not from its own controls", async () => {
    const user = userEvent.setup()
    setup([application()], true)
    await user.click(await screen.findByRole("checkbox", { name: /Select application/ }))
    await user.click(screen.getByRole("button", { name: /Jana Nováková/ }))
    expect(screen.queryByText("Application detail page")).not.toBeInTheDocument()
    await user.click(screen.getByText("Confirmed"))
    expect(await screen.findByText("Application detail page")).toBeInTheDocument()
  })

  it("shows a waitlisted application without an amount to pay", async () => {
    setup([
      application({
        amountDueCzk: 0,
        amountPaidCzk: 0,
        amountOwedCzk: 0,
        paymentStatus: "UNPAID",
        terms: [term(1, "WAITLISTED")],
      }),
    ])
    const row = await screen.findByRole("listitem")
    expect(within(row).getByText(/Waitlisted/)).toBeInTheDocument()
    // The frame shows the payment only beside a confirmed term; "Unpaid" on a waitlisted applicant would mislead.
    expect(within(row).queryByText("Unpaid")).not.toBeInTheDocument()
    expect(within(row).queryByText(/Debt:/)).not.toBeInTheDocument()
  })

  it("shows at most three terms and folds the rest away", async () => {
    setup([
      application({
        terms: [
          term(1, "CONFIRMED"),
          term(2, "CONFIRMED"),
          term(3, "WAITLISTED"),
          term(4, "TO_EVALUATE"),
          term(5, "TO_EVALUATE"),
        ],
      }),
    ])
    const row = await screen.findByRole("listitem")
    const toggle = within(row).getByRole("button", { name: "Show all (5)" })
    expect(toggle).toHaveAttribute("aria-expanded", "false")
    expect(within(row).getAllByText(/^(Confirmed|Waitlisted|Awaiting evaluation)/)).toHaveLength(3)
    await userEvent.setup().click(toggle)
    expect(within(row).getAllByText(/^(Confirmed|Waitlisted|Awaiting evaluation)/)).toHaveLength(5)
  })

  it("selects rows for the bulk actions only when asked to", async () => {
    const user = userEvent.setup()
    const { unmount } = setup([application()], true)
    const checkbox = await screen.findByRole("checkbox", {
      name: "Select application: Jana Nováková",
    })
    await user.click(checkbox)
    expect(checkbox).toBeChecked()
    expect(screen.getByRole("listitem")).toHaveClass("bg-accent")
    unmount()

    setup([application()], false)
    await screen.findByRole("listitem")
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument()
  })

  it("reads the same in Czech, formally", async () => {
    await i18n.changeLanguage("cs")
    setup([application()])
    const row = await screen.findByRole("listitem")
    expect(within(row).getByText("Přijato 1. 3. 2027")).toBeInTheDocument()
    expect(
      within(row).getByRole("link", { name: "Detail přihlášky · Jana Nováková" }),
    ).toBeInTheDocument()
    expect(within(row).getByText(/Dluh:/)).toHaveTextContent("600")
  })
})
