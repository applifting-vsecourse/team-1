import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { RoomSelectionBar } from "./RoomSelectionBar"

describe(RoomSelectionBar.name, () => {
  it("keeps the select-all action available when all empty rooms are selected", () => {
    render(
      <RoomSelectionBar
        count={2}
        emptyCount={2}
        otherPageCount={0}
        deleteTrigger={{ current: null }}
        onSelectAll={vi.fn()}
        onClear={vi.fn()}
        onDelete={vi.fn()}
      />,
    )

    expect(screen.getByRole("button", { name: "Select all empty rooms (2)" })).toBeEnabled()
    expect(screen.getByRole("status")).toHaveTextContent("Selected: 2")
  })
})
