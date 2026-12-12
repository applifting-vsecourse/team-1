import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { UploadField } from "./UploadField"

describe("UploadField", () => {
  it("prevents file navigation across the page only while mounted", () => {
    const onSelect = vi.fn()
    const { unmount } = render(
      <>
        <h1>Import</h1>
        <UploadField
          title="Upload statement"
          description="Choose a statement"
          buttonLabel="Browse"
          accept=".csv"
          isDisabled
          onSelect={onSelect}
        />
      </>,
    )
    const heading = screen.getByRole("heading", { name: "Import" })
    const file = new File(["statement"], "statement.csv", { type: "text/csv" })
    const dataTransfer = { types: ["Files"], files: [file], dropEffect: "copy" }
    expect(fireEvent.dragOver(heading, { dataTransfer })).toBe(false)
    expect(dataTransfer.dropEffect).toBe("none")
    expect(fireEvent.drop(heading, { dataTransfer })).toBe(false)
    expect(fireEvent.dragOver(heading, { dataTransfer: { types: ["text/plain"] } })).toBe(true)
    expect(onSelect).not.toHaveBeenCalled()

    unmount()
    expect(fireEvent.drop(document.body, { dataTransfer })).toBe(true)
  })
})
