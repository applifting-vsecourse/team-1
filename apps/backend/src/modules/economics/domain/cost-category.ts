import { Locale, LOCALES } from "@/core/email/locale"

export type CostCategoryKey =
  "VENUE" | "TRANSPORT" | "FOOD" | "STAFF" | "MATERIALS_AND_PROGRAMME" | "OTHER"

export type CostCategory = {
  id: string
  defaultKey: CostCategoryKey | null
  name: string | null
  position: number
}

/** The first cost item keeping a category from being removed, with the name of its event. */
export type CostCategoryUse = { item: string; event: string }

export type ListedCostCategory = CostCategory & { usedBy: CostCategoryUse | null }

// The order of the keys is the order an event starts with (D-213).
const DEFAULT_NAMES: Record<CostCategoryKey, Record<Locale, string>> = {
  VENUE: { cs: "Prostory", en: "Venue" },
  TRANSPORT: { cs: "Doprava", en: "Transport" },
  FOOD: { cs: "Strava", en: "Food" },
  STAFF: { cs: "Lidé", en: "Staff" },
  MATERIALS_AND_PROGRAMME: { cs: "Materiál a program", en: "Program & Entertainment" },
  OTHER: { cs: "Ostatní", en: "Other" },
}

export const COST_CATEGORY_KEYS = Object.keys(DEFAULT_NAMES) as CostCategoryKey[]

/** The categories every new event gets, as its own copy (D-278). */
export const defaultCostCategories = (
  organizationId: string,
): { organizationId: string; defaultKey: CostCategoryKey; position: number }[] =>
  COST_CATEGORY_KEYS.map((defaultKey, position) => ({ organizationId, defaultKey, position }))

/** A name of its own is shown as written; a default category without one is translated. */
export const costCategoryName = (
  { name, defaultKey }: Pick<CostCategory, "name" | "defaultKey">,
  locale: Locale,
): string => name ?? (defaultKey ? DEFAULT_NAMES[defaultKey][locale] : "")

export const MAX_COST_CATEGORY_NAME = 200

/** „Ostatní“ cannot be renamed or removed (D-230). */
export const isFixedCostCategory = ({ defaultKey }: Pick<CostCategory, "defaultKey">): boolean =>
  defaultKey === "OTHER"

export const isCostCategoryRemovable = (use: CostCategoryUse | null): use is null => use === null

/**
 * Where a new category goes: after the others, gaps left by removed ones included, and before
 * „Ostatní“, which moves after it to stay last (D-277).
 */
export const newCostCategoryPosition = (
  categories: CostCategory[],
): { position: number; last: { id: string; position: number } | null } => {
  const position = Math.max(-1, ...categories.map((category) => category.position)) + 1
  const last = categories.find(isFixedCostCategory)
  return { position, last: last ? { id: last.id, position: position + 1 } : null }
}

export type CostCategoryOrder = { previous: string[]; ordered: string[] }

const sameOrder = (left: string[], right: string[]): boolean =>
  left.length === right.length && left.every((id, index) => id === right[index])

/** Accept only a permutation of the current editable categories, or a retry already applied. */
export const reorderedCostCategoryPositions = (
  categories: CostCategory[],
  { previous, ordered }: CostCategoryOrder,
): { id: string; position: number }[] | null => {
  const editable = categories.filter((category) => !isFixedCostCategory(category))
  const current = editable.map(({ id }) => id)
  const editableIds = new Set(current)
  const matchesCategories = (ids: string[]): boolean =>
    ids.length === current.length &&
    new Set(ids).size === current.length &&
    ids.every((id) => editableIds.has(id))

  if (!matchesCategories(previous) || !matchesCategories(ordered)) return null
  if (sameOrder(ordered, current)) return []
  if (!sameOrder(previous, current)) return null

  const destinations = new Map(ordered.map((id, position) => [id, position]))
  return categories.flatMap((category) => {
    const position = destinations.get(category.id) ?? ordered.length
    return category.position === position ? [] : [{ id: category.id, position }]
  })
}

const comparable = (name: string): string => name.trim().normalize("NFC").toLocaleLowerCase("cs")

/** Every name a category is shown under: a default one differs by language. */
const shownNames = (category: Pick<CostCategory, "name" | "defaultKey">): string[] =>
  LOCALES.map((locale) => comparable(costCategoryName(category, locale)))

/** Whether the category would share a shown name with another one, in either language. */
export const isCostCategoryNameTaken = (
  category: Pick<CostCategory, "name" | "defaultKey">,
  others: CostCategory[],
): boolean => {
  const names = shownNames(category)
  return others.some((other) => shownNames(other).some((name) => names.includes(name)))
}

/**
 * The name to store after a rename by somebody reading `locale`. A name left as it was changes
 * nothing, and a default category given back its own name follows the language again.
 */
export const renamedCostCategory = (
  category: CostCategory,
  name: string,
  locale: Locale,
): string | null => {
  if (name === costCategoryName(category, locale)) return category.name
  const isDefaultName =
    category.defaultKey !== null && name === DEFAULT_NAMES[category.defaultKey][locale]
  return isDefaultName ? null : name
}
