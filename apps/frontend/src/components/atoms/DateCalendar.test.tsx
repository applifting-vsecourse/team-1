import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { DateCalendar } from "./DateCalendar"

vi.stubGlobal(
  "ResizeObserver",
  class {
    observe = vi.fn()
    disconnect = vi.fn()
  },
)

describe("DateCalendar", () => {
  it("shows one month in the header, arrows and grid when the bounds move under it", () => {
    const calendar = (start: Date, end: Date) => (
      <DateCalendar
        mode="single"
        required
        selected={undefined}
        onSelect={vi.fn()}
        month={new Date(2027, 7, 1)}
        onMonthChange={vi.fn()}
        startMonth={start}
        endMonth={end}
      />
    )
    const view = render(calendar(new Date(2027, 5, 1), new Date(2030, 11, 1)))
    expect(screen.getByRole("button", { name: "August 2027" })).toBeVisible()

    view.rerender(calendar(new Date(2027, 5, 1), new Date(2027, 5, 25)))
    expect(screen.getByRole("button", { name: "June 2027" })).toBeVisible()
    expect(screen.getByRole("button", { name: /10 June 2027/ })).toBeVisible()
    expect(screen.getByRole("button", { name: "Previous month" })).toBeDisabled()
    expect(screen.getByRole("button", { name: "Next month" })).toBeDisabled()

    view.rerender(calendar(new Date(2027, 8, 1), new Date(2030, 11, 1)))
    expect(screen.getByRole("button", { name: "September 2027" })).toBeVisible()
  })

  it.each([false, true])(
    "shows the hint above both picker grids (compact %s)",
    async (isCompact) => {
      const user = userEvent.setup()
      render(
        <DateCalendar
          isCompact={isCompact}
          mode="single"
          required
          selected={undefined}
          onSelect={vi.fn()}
          month={new Date(2027, 7, 1)}
          onMonthChange={vi.fn()}
          startMonth={new Date(2027, 0, 1)}
          endMonth={new Date(2030, 11, 1)}
        />,
      )

      await user.click(screen.getByRole("button", { name: "August 2027" }))
      const hint = screen.getByRole("status")
      expect(hint).toHaveTextContent("Choose a month.")
      expect(hint.nextElementSibling).toHaveAttribute("role", "group")

      await user.click(screen.getByRole("button", { name: "2027" }))
      expect(hint).toHaveTextContent("Choose a year.")
      expect(hint.nextElementSibling).toHaveAttribute("role", "group")
    },
  )

  it("marks the given today, not the one of the browser's time zone", () => {
    render(
      <DateCalendar
        mode="single"
        required
        selected={undefined}
        onSelect={vi.fn()}
        month={new Date(2027, 5, 1)}
        onMonthChange={vi.fn()}
        startMonth={new Date(2027, 5, 1)}
        endMonth={new Date(2027, 5, 1)}
        today={new Date(2027, 5, 2)}
      />,
    )
    expect(screen.getByRole("button", { name: /^Today/ })).toHaveTextContent("2")
  })
})
