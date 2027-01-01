import type { KitchenTerm } from "@/features/meals/api/meals"

export type KitchenDay = KitchenTerm["dailyMeals"][number]

/** Names a combination of options. */
export type NameOfCombination = (optionIds: string[]) => string
