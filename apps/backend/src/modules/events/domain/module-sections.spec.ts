import { NO_OPTIONAL_MODULES } from "./event-modules"
import { addedSections, sectionVisits } from "./module-sections"

const logistics = { ...NO_OPTIONAL_MODULES, documentsLogistics: true }

describe("module sections", () => {
  it("only announces additions and expands logistics to four separate sections", () => {
    expect(addedSections(NO_OPTIONAL_MODULES, logistics)).toEqual([
      "meals",
      "transport",
      "program",
      "board",
    ])
    expect(addedSections(logistics, logistics)).toEqual([])
    expect(addedSections(logistics, { ...NO_OPTIONAL_MODULES, payments: true })).toEqual([
      "payments",
    ])
  })

  it("distinguishes initial, new, opened and hidden sections", () => {
    const history = new Map([
      ["meals", new Date()],
      ["transport", null],
      ["payments", null],
    ] as const)
    expect(sectionVisits(logistics, history)).toEqual({
      newSections: ["transport"],
      unvisitedSections: ["transport", "program", "board"],
    })
  })
})
