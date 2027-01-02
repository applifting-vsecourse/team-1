import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router"
import { render, screen, within } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { EmailDeliveryIssuesPage } from "@/routes/organizer/_app/events/$eventId/-EmailDeliveryIssuesPage"

const issue = {
  id: "i1",
  applicationId: "a1",
  recipient: "jana@example.com",
  recipientName: "Jana Nováková",
  status: "FAILED",
  template: "APPLICATION_CHANGE",
  applicationChangeKind: "WAITLISTED",
  lastAttemptAt: "2027-07-12T10:00:00.000Z",
}

function renderPage(issues: object[]) {
  vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json(issues))
  const root = createRootRoute()
  const page = createRoute({
    getParentRoute: () => root,
    path: "/",
    component: () => <EmailDeliveryIssuesPage eventId="e1" />,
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
}

afterEach(() => vi.restoreAllMocks())

describe("EmailDeliveryIssuesPage", () => {
  it("shows the recipient's name with the address, or the address alone", async () => {
    renderPage([
      issue,
      {
        ...issue,
        id: "i2",
        recipient: "bez.jmena@example.com",
        recipientName: null,
        status: "UNCERTAIN",
        template: "PAYMENT_RECEIVED",
        applicationChangeKind: null,
      },
    ])

    const table = await screen.findByRole("table", { name: "Undelivered emails" })
    const [, named, unnamed] = within(table).getAllByRole("row")
    expect(within(named!).getByText("Jana Nováková")).toBeInTheDocument()
    expect(within(named!).getByText("jana@example.com")).toBeInTheDocument()
    expect(within(unnamed!).getAllByRole("cell")[0]).toHaveTextContent(/^bez\.jmena@example\.com$/)
  })

  it("shows the return time and address guidance in both layouts", async () => {
    const returnedAt = "2027-07-14T08:30:00.000Z"
    renderPage([issue, { ...issue, id: "i2", status: "RETURNED", lastAttemptAt: returnedAt }])

    const table = await screen.findByRole("table")
    expect(within(table).getByRole("columnheader", { name: "Time" })).toBeInTheDocument()
    for (const layout of [table, screen.getByRole("list")]) {
      const row = within(layout).getByText("Returned").closest("tr, li")!
      expect(row).toHaveTextContent("This address probably doesn’t exist. Please check it.")
      expect(row.querySelector("time")).toHaveAttribute("datetime", returnedAt)
    }
  })

  it("says so when every e-mail was delivered", async () => {
    renderPage([])

    expect(await screen.findByText("No undelivered emails")).toBeInTheDocument()
    expect(screen.queryByRole("table")).not.toBeInTheDocument()
  })
})
