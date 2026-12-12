import {
  CostCategory,
  costCategoryName,
  defaultCostCategories,
  isCostCategoryNameTaken,
  isCostCategoryRemovable,
  isFixedCostCategory,
  newCostCategoryPosition,
  renamedCostCategory,
  reorderedCostCategoryPositions,
} from "./cost-category"

const venue: CostCategory = { id: "venue", defaultKey: "VENUE", name: null, position: 0 }
const insurance: CostCategory = { id: "own", defaultKey: null, name: "Pojištění", position: 6 }

describe("default cost categories", () => {
  it("come in the order of D-213, in both languages", () => {
    const categories = defaultCostCategories("org").map((category) => ({ ...category, name: null }))

    expect(categories.map((category) => category.position)).toEqual([0, 1, 2, 3, 4, 5])
    expect(categories.map((category) => costCategoryName(category, "cs"))).toEqual([
      "Prostory",
      "Doprava",
      "Strava",
      "Lidé",
      "Materiál a program",
      "Ostatní",
    ])
    expect(categories.map((category) => costCategoryName(category, "en"))).toEqual([
      "Venue",
      "Transport",
      "Food",
      "Staff",
      "Program & Entertainment",
      "Other",
    ])
  })

  it("keep a name of their own untranslated", () => {
    expect(costCategoryName({ defaultKey: "VENUE", name: "Chata" }, "en")).toBe("Chata")
    expect(costCategoryName({ defaultKey: null, name: "Pojištění" }, "en")).toBe("Pojištění")
  })
})

describe("rules of an event's categories (US-823)", () => {
  it("keep only „Ostatní“ from being renamed or removed (D-230)", () => {
    const fixed = defaultCostCategories("org").filter(isFixedCostCategory)

    expect(fixed.map((category) => category.defaultKey)).toEqual(["OTHER"])
    expect(isFixedCostCategory(insurance)).toBe(false)
  })

  it("take a name regardless of case, spaces around it and the language of a default one", () => {
    const own = (name: string) => ({ name, defaultKey: null })
    for (const name of ["pojištění", " POJIŠTĚNÍ ", "Pojištění".normalize("NFD")])
      expect(isCostCategoryNameTaken(own(name), [insurance])).toBe(true)
    expect(isCostCategoryNameTaken(own("Prostory"), [venue])).toBe(true)
    expect(isCostCategoryNameTaken(own("venue"), [venue])).toBe(true)
    expect(isCostCategoryNameTaken(own("Pojistění"), [venue, insurance])).toBe(false)
    // A renamed default one frees the names it started with.
    expect(isCostCategoryNameTaken(own("Prostory"), [{ ...venue, name: "Chata" }])).toBe(false)
  })

  it("count both names of a default category that follows the language again", () => {
    const venueInEnglish: CostCategory = { ...insurance, name: "Venue" }

    expect(isCostCategoryNameTaken(venue, [venueInEnglish])).toBe(true)
    expect(isCostCategoryNameTaken(venue, [insurance])).toBe(false)
  })

  it("store a name of its own, and follow the language again for the default one", () => {
    expect(renamedCostCategory(venue, "Chata", "cs")).toBe("Chata")
    expect(renamedCostCategory(venue, "Prostory", "cs")).toBeNull()
    expect(renamedCostCategory({ ...venue, name: "Chata" }, "Prostory", "cs")).toBeNull()
    // A Czech reader asking for „Venue“ means that word, in every language.
    expect(renamedCostCategory(venue, "Venue", "cs")).toBe("Venue")
    // Saved unchanged: the stored name stays as it is.
    expect(renamedCostCategory({ ...venue, name: "Venue" }, "Venue", "en")).toBe("Venue")
    expect(renamedCostCategory(insurance, "Pojištění", "cs")).toBe("Pojištění")
  })
})

describe("newCostCategoryPosition (D-277)", () => {
  const at = (id: string, position: number, defaultKey: "VENUE" | "OTHER" | null = null) => ({
    id,
    defaultKey,
    name: null,
    position,
  })

  it("goes after the others and moves „Ostatní“ after it, also over a gap", () => {
    // Positions 1 to 4 were removed, and „Ostatní“ is not the highest yet.
    expect(
      newCostCategoryPosition([at("venue", 0, "VENUE"), at("other", 5, "OTHER"), at("own", 7)]),
    ).toEqual({ position: 8, last: { id: "other", position: 9 } })
  })

  it("starts at 0 in an empty list", () => {
    expect(newCostCategoryPosition([])).toEqual({ position: 0, last: null })
  })
})

describe("removing a cost category", () => {
  it("is allowed only without a cost item", () => {
    expect(isCostCategoryRemovable(null)).toBe(true)
    expect(isCostCategoryRemovable({ item: "Rent", event: "Camp" })).toBe(false)
  })
})

describe("reordering cost categories (US-957)", () => {
  const food: CostCategory = { id: "food", defaultKey: "FOOD", name: null, position: 2 }
  const other: CostCategory = { id: "other", defaultKey: "OTHER", name: null, position: 7 }
  const categories = [venue, food, insurance, other]
  const previous = ["venue", "food", "own"]

  it("writes the new positions, closing gaps and keeping Other last", () => {
    expect(
      reorderedCostCategoryPositions(categories, { previous, ordered: ["venue", "own", "food"] }),
    ).toEqual([
      { id: "own", position: 1 },
      { id: "other", position: 3 },
    ])
  })

  it("ignores an already applied order", () => {
    expect(
      reorderedCostCategoryPositions(categories, {
        previous: ["food", "venue", "own"],
        ordered: previous,
      }),
    ).toEqual([])
  })

  it("rejects a stale order when the requested order differs from the current one", () => {
    expect(
      reorderedCostCategoryPositions(categories, {
        previous: ["food", "venue", "own"],
        ordered: ["own", "food", "venue"],
      }),
    ).toBeNull()
  })

  it.each([
    ["fixed", ["other", "food", "own"]],
    ["duplicate", ["venue", "venue", "own"]],
    ["missing", ["venue", "food"]],
  ])("rejects a %s category in either list", (_description, invalid) => {
    expect(reorderedCostCategoryPositions(categories, { previous, ordered: invalid })).toBeNull()
    expect(
      reorderedCostCategoryPositions(categories, { previous: invalid, ordered: previous }),
    ).toBeNull()
  })
})
