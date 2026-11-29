import { INTL_LOCALES, type Language } from "@/i18n"

/** The largest amount the API stores; no business limit is decided yet. */
const MAX_AMOUNT_CZK = 2_147_483_647

/** Whole crowns from what was typed (`180 000`, in English also `180,000`), or null. */
export function parseAmount(text: string, language: Language): number | null {
  let digits = text.replace(/\s/g, "")
  if (language === "en" && /^\d{1,3}(,\d{3})+$/.test(digits)) digits = digits.replaceAll(",", "")
  if (!/^\d+$/.test(digits)) return null
  const amount = Number(digits)
  return amount <= MAX_AMOUNT_CZK ? amount : null
}

/** A valid amount with its thousands separated; anything else stays as typed. */
export function groupAmount(text: string, language: Language): string {
  const amount = parseAmount(text, language)
  return amount === null ? text : new Intl.NumberFormat(INTL_LOCALES[language]).format(amount)
}
