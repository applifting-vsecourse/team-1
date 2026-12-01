import { INTL_LOCALES, type Language } from "@/i18n"

/** Same limit as the API (issue #814). */
export const MAX_AMOUNT_CZK = 100_000_000
/** Same technical limit of „price × quantity“ as the API. */
export const MAX_QUANTITY = 1_000_000

/** Whole crowns from what was typed (`180 000`, in English also `180,000`), or null. */
export function parseAmount(text: string, language: Language): number | null {
  let digits = text.replace(/\s/g, "")
  if (language === "en" && /^\d{1,3}(,\d{3})+$/.test(digits)) digits = digits.replaceAll(",", "")
  if (!/^\d+$/.test(digits)) return null
  return Number(digits)
}

/** Whole crowns with the thousands separated; anything else stays as typed. */
export function groupAmount(text: string, language: Language): string {
  const amount = parseAmount(text, language)
  return amount === null || !Number.isSafeInteger(amount)
    ? text
    : new Intl.NumberFormat(INTL_LOCALES[language]).format(amount)
}
