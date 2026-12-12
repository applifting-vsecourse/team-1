import type { TFunction } from "i18next"

import type { AdminFeeEvent } from "@/features/admin-fees/api/adminFees"

/** „Všechny moduly“ when all four are on, otherwise the names in the order of the price list. */
export function modulesLabel(t: TFunction<"adminFees">, modules: AdminFeeEvent["modules"]): string {
  if (modules.length === 4) return t("allModules")
  return modules.map((line) => t(`module.${line.module}`)).join(", ")
}
