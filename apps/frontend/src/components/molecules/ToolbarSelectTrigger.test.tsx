import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { ToolbarSelectTrigger } from "@/components/molecules/ToolbarSelectTrigger"
import { Select, SelectContent, SelectItem } from "@/components/ui/select"

// F6: no label above the field — the filter's name is a muted prefix inside it.
describe("ToolbarSelectTrigger", () => {
  it("names the select by its prefix and shows the value next to it at 44 px", () => {
    render(
      <Select value="t1">
        <ToolbarSelectTrigger label="Term" />
        <SelectContent>
          <SelectItem value="t1">Week 1 · 4–10 Jul 2027</SelectItem>
        </SelectContent>
      </Select>,
    )

    const select = screen.getByRole("combobox", { name: "Term" })
    expect(select).toHaveTextContent("TermWeek 1 · 4–10 Jul 2027")
    expect(select).toHaveClass("h-control", "w-full", "lg:w-auto")
    expect(screen.getByText("Term")).toHaveClass("text-muted-foreground")
    expect(document.querySelector("label")).toBeNull()
  })

  it("shows just „All“ for a filter set to everything, while the list keeps the full option", () => {
    render(
      <Select value="all">
        <ToolbarSelectTrigger
          label="Status"
          isAll
        />
        <SelectContent>
          <SelectItem value="all">All statuses</SelectItem>
        </SelectContent>
      </Select>,
    )

    expect(screen.getByRole("combobox", { name: "Status" })).toHaveTextContent(/^StatusAll$/)
  })
})
