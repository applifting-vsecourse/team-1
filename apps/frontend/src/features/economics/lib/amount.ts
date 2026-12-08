import type { ChangeEvent } from "react"

import { INTL_LOCALES, type Language } from "@/i18n"

/** Same limit as the API. */
export const MAX_AMOUNT_CZK = 100_000_000
/** Same limit of „price × quantity“ as the API (D-262). */
export const MAX_QUANTITY = 100_000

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

/** Input events that bring in text from elsewhere, commas included. */
const BROUGHT_IN = ["insertFromPaste", "insertFromDrop", "insertReplacementText", "insertFromYank"]

const digitsIn = (text: string) => text.replace(/\D/g, "").length

/** Where the caret stands after `count` digits. */
function afterDigits(text: string, count: number): number {
  let index = 0
  for (let seen = 0; seen < count && index < text.length; index++) {
    if (/\d/.test(text[index]!)) seen++
  }
  return index
}

/**
 * Separates thousands in a field while it is typed in. `previous` is the value before this change;
 * `caret` stays behind the same digit. What can't be read as an amount stays as typed.
 * `inputType` is the one of the input event.
 */
export function groupTypedAmount(
  text: string,
  caret: number,
  previous: string,
  language: Language,
  inputType = "insertText",
): { text: string; caret: number } {
  let digits = text.replace(/\s/g, "")
  // In English a digit typed into `4,500` leaves its comma out of place. A comma the user has just
  // typed or pasted is not regrouped: `10,5` must not become 105. The text alone can't tell a pasted
  // `1,5` from `1,500` with two zeros deleted, hence `inputType`.
  const commas = (value: string) => value.split(",").length
  if (
    language === "en" &&
    !BROUGHT_IN.includes(inputType) &&
    parseAmount(previous, language) !== null &&
    commas(text) <= commas(previous)
  ) {
    digits = digits.replaceAll(",", "")
  }
  // A leading zero is on the way to another number (`10 000` → `0 000` → `20 000`).
  if (/^0\d/.test(digits)) return { text, caret }
  if (parseAmount(digits, language) === null) return { text, caret }
  const grouped = groupAmount(digits, language)
  return { text: grouped, caret: afterDigits(grouped, digitsIn(text.slice(0, caret))) }
}

/** `groupTypedAmount` on the field itself, in its `onChange`, before the form reads the value. */
export function groupAmountInput(
  event: ChangeEvent<HTMLInputElement>,
  previous: string,
  language: Language,
): void {
  const input = event.target
  const next = groupTypedAmount(
    input.value,
    input.selectionStart ?? input.value.length,
    previous,
    language,
    (event.nativeEvent as Partial<InputEvent>).inputType,
  )
  if (next.text === input.value) return
  input.value = next.text
  input.setSelectionRange(next.caret, next.caret)
}
