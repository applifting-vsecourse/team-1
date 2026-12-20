import type { TFunction } from "i18next"

import type { EventFee } from "@/lib/fee-schema"

/** „Všechny moduly“ when all four are on, otherwise the names in the order of the price list. */
export function modulesLabel(t: TFunction<"adminFees">, modules: EventFee["modules"]): string {
  if (modules.length === 4) return t("allModules")
  return modules.map((line) => t(`module.${line.module}`)).join(", ")
}
