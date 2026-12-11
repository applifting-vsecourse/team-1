import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { expect, it } from "vitest"

import { ROUTES } from "@/app/routes"

import { PaymentsViewNavigation } from "./PaymentsViewNavigation"

it("switches between payment routes and derives the current view from the URL", async () => {
  const root = createRootRoute()
  const payments = createRoute({
    getParentRoute: () => root,
    path: ROUTES.organizer.eventPayments,
    component: () => (
      <PaymentsViewNavigation
        eventId="e1"
        view="payments"
      />
    ),
  })
  const overpayments = createRoute({
    getParentRoute: () => root,
    path: ROUTES.organizer.eventOverpayments,
    component: () => (
      <PaymentsViewNavigation
        eventId="e1"
        view="overpayments"
      />
    ),
  })
  const router = createRouter({
    routeTree: root.addChildren([payments, overpayments]),
    history: createMemoryHistory({
      initialEntries: ["/organizer/events/e1/payments/overpayments"],
    }),
  })
  const user = userEvent.setup()
  render(<RouterProvider router={router} />)

  expect(await screen.findByRole("radio", { name: "Overpayments", checked: true })).toBeVisible()
  await user.click(screen.getByRole("radio", { name: "Payments" }))
  expect(await screen.findByRole("radio", { name: "Payments", checked: true })).toBeVisible()
  expect(router.state.location.pathname).toBe("/organizer/events/e1/payments")
  await user.click(screen.getByRole("radio", { name: "Overpayments" }))
  expect(await screen.findByRole("radio", { name: "Overpayments", checked: true })).toBeVisible()
  expect(router.state.location.pathname).toBe("/organizer/events/e1/payments/overpayments")

  router.history.back()
  await waitFor(() => expect(router.state.location.pathname).toBe("/organizer/events/e1/payments"))
  expect(await screen.findByRole("radio", { name: "Payments", checked: true })).toBeVisible()
})
