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

// The order of the keys is the order an organization starts with (D-213).
const DEFAULT_NAMES: Record<CostCategoryKey, Record<Locale, string>> = {
  VENUE: { cs: "Prostory", en: "Venue" },
  TRANSPORT: { cs: "Doprava", en: "Transport" },
  FOOD: { cs: "Strava", en: "Food" },
  STAFF: { cs: "Lidé", en: "Staff" },
  MATERIALS_AND_PROGRAMME: { cs: "Materiál a program", en: "Program & Entertainment" },
  OTHER: { cs: "Ostatní", en: "Other" },
}

/** The categories every new organization gets. */
export const defaultCostCategories = (): { defaultKey: CostCategoryKey; position: number }[] =>
  (Object.keys(DEFAULT_NAMES) as CostCategoryKey[]).map((defaultKey, position) => ({
    defaultKey,
    position,
  }))

/** A name of its own is shown as written; a default category without one is translated. */
export const costCategoryName = (
  { name, defaultKey }: Pick<CostCategory, "name" | "defaultKey">,
  locale: Locale,
): string => name ?? (defaultKey ? DEFAULT_NAMES[defaultKey][locale] : "")

export const MAX_COST_CATEGORY_NAME = 200

/** „Ostatní“ cannot be renamed or removed (D-230). */
export const isFixedCostCategory = ({ defaultKey }: Pick<CostCategory, "defaultKey">): boolean =>
  defaultKey === "OTHER"

const comparable = (name: string): string => name.trim().normalize("NFC").toLocaleLowerCase("cs")

/**
 * Whether one of the categories is shown under this name. A default one is shown differently in
 * each language, so both count: no reader may see the same name twice.
 */
export const isCostCategoryNameTaken = (name: string, categories: CostCategory[]): boolean =>
  categories.some((category) =>
    LOCALES.some((locale) => comparable(costCategoryName(category, locale)) === comparable(name)),
  )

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
