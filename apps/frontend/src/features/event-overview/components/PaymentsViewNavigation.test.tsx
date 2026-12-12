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

function renderNavigation(initialPath: string) {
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
      initialEntries: [initialPath],
    }),
  })
  render(<RouterProvider router={router} />)
  return router
}

it("switches between payment routes and derives the current view from the URL", async () => {
  const user = userEvent.setup()
  const router = renderNavigation("/organizer/events/e1/payments/overpayments")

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

it("keeps keyboard focus on the active view after navigation", async () => {
  const user = userEvent.setup()
  renderNavigation("/organizer/events/e1/payments")

  const payments = await screen.findByRole("radio", { name: "Payments", checked: true })
  await user.tab()
  expect(payments).toHaveFocus()

  await user.keyboard("[ArrowRight]")
  expect(screen.getByRole("radio", { name: "Overpayments" })).toHaveFocus()
  await user.keyboard("[Space]")
  const overpayments = await screen.findByRole("radio", { name: "Overpayments", checked: true })
  await waitFor(() => expect(overpayments).toHaveFocus())

  await user.keyboard("[ArrowLeft][Space]")
  const activePayments = await screen.findByRole("radio", { name: "Payments", checked: true })
  await waitFor(() => expect(activePayments).toHaveFocus())
})
