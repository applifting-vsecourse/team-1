import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router"
import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { Table, TableBody } from "@/components/ui/table"

import type { Income } from "@/features/economics/api/costs"

import { IncomeRow } from "./IncomeRow"

const fee: Income = {
  id: "i2",
  name: "Storno poplatky",
  amount: 2000,
  date: "2027-03-05",
  kind: "CANCELLATION_FEE",
  application: { id: "a1", number: 2027001, name: "Adam Dvořák" },
}

async function renderRow(income: Income) {
  const root = createRootRoute({
    component: () => (
      <Table>
        <TableBody>
          <IncomeRow
            eventId="e1"
            income={income}
            onEdit={vi.fn()}
            onDelete={vi.fn()}
          />
        </TableBody>
      </Table>
    ),
  })
  const router = createRouter({
    routeTree: root.addChildren([createRoute({ getParentRoute: () => root, path: "/" })]),
    history: createMemoryHistory({ initialEntries: ["/"] }),
  })
  render(<RouterProvider router={router} />)
  await screen.findByRole("row")
}

describe("IncomeRow", () => {
  it("labels a cancellation fee, names its application and links to it without edit actions", async () => {
    await renderRow(fee)

    expect(screen.getByText("Cancellation fees")).toBeVisible()
    expect(screen.getByText("Adam Dvořák")).toBeVisible()
    expect(screen.getByRole("link", { name: "Application detail" })).toHaveAttribute(
      "href",
      expect.stringContaining("/a1") as string,
    )
    expect(screen.queryByRole("button")).not.toBeInTheDocument()
  })
})
