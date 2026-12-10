import { render } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { PrintChecklist, type Checklist } from "@/components/molecules/PrintChecklist"

const termList: Checklist = {
  title: "Letní kemp",
  headline: "Letní týden",
  context: "12. 7. – 18. 7. 2027",
  detailHeading: "Telefon",
  footer: "Letní kemp",
  rows: [
    { id: "a1", name: "Jana Test", detail: "+420 111" },
    { id: "a2", name: "Adam Test", detail: null },
  ],
}

describe("PrintChecklist", () => {
  it("prints the participants list of a term as before: heading above the table, three columns, no page numbering", () => {
    const { container } = render(<PrintChecklist checklist={termList} />)
    const area = container.querySelector("[data-print-area]")!

    expect(container.querySelector("style")).toBeNull()
    expect(area.firstElementChild?.tagName).toBe("HEADER")
    expect(area.querySelector("thead h2")).toBeNull()
    expect(Array.from(area.querySelectorAll("col")).map((col) => col.className)).toEqual([
      "w-7",
      "",
      "w-1/4",
    ])
    expect(Array.from(area.querySelectorAll("thead th")).map((th) => th.textContent)).toEqual([
      "Name",
      "Telefon",
    ])
    expect(area.querySelectorAll("tbody tr")).toHaveLength(2)
    expect(area.querySelectorAll("[colspan]")).toHaveLength(1) // only the footer spacer
    expect(area.querySelectorAll("tbody tr")[1]).toHaveTextContent("Adam Test—")
    expect(area.querySelector("tbody")?.nextElementSibling?.tagName).toBe("TFOOT")
    expect(area.querySelector("header p")).toHaveClass("text-sm")
    expect(area.querySelector("header p")).not.toHaveClass("font-medium")
  })

  it("repeats the heading and numbers the pages only for a list that asks for it, with the absent rows below", () => {
    const { container } = render(
      <PrintChecklist
        checklist={{
          ...termList,
          isHeaderRepeated: true,
          absent: {
            title: "Not taking this ride: 1",
            reasonHeading: "Reason",
            rows: [{ id: "a3", name: "Tereza Test", detail: null, reason: "Arrives later" }],
          },
        }}
      />,
    )
    const area = container.querySelector("[data-print-area]")!

    expect(container.querySelector("style")?.textContent).toContain("counter(page)")
    expect(area.querySelector("thead h2")).toHaveTextContent("Letní kemp")
    // The absent table has its own columns; the list above keeps three.
    expect(area.querySelectorAll("table")).toHaveLength(2)
    expect(area.querySelectorAll("table")[0]!.querySelectorAll("col")).toHaveLength(3)
    expect(area.querySelectorAll("table")[1]!.querySelectorAll("col")).toHaveLength(4)
    expect(area).toHaveTextContent("Not taking this ride: 1")
    expect(area).toHaveTextContent("Tereza Test—Arrives later")
  })
})
