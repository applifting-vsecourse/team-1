import { describe, expect, it } from "vitest"

import { i18n, LANGUAGES } from "@/i18n"
import { ALL_MODULES_PRICE_CZK, EVENT_MODULE_LIST, MODULE_PRICES_CZK } from "@/lib/event-modules"
import { formatCzk } from "@/lib/money"

describe("module prices", () => {
  it("adds up the base and every paid module", () => {
    expect(ALL_MODULES_PRICE_CZK).toBe(80)
  })

  // The rows of the module list have their price in the translation.
  it.each(LANGUAGES)("match the prices written in the texts (%s)", (lng) => {
    const plain = (text: string) => text.replace(/\s/g, " ")
    for (const module of ["base", ...EVENT_MODULE_LIST] as const) {
      expect(plain(i18n.t(`modules.${module}.price`, { ns: "events", lng }))).toContain(
        plain(formatCzk(MODULE_PRICES_CZK[module], lng)),
      )
    }
  })
})
