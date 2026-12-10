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
 * `change` is what the input event says about the change.
 */
export function groupTypedAmount(
  text: string,
  caret: number,
  previous: string,
  language: Language,
  change: { inputType?: string; data?: string | null } = {},
): { text: string; caret: number } {
  let digits = text.replace(/\s/g, "")
  // In English a digit typed into `4,500` leaves its comma out of place. A comma the user has just
  // typed or pasted is not regrouped: `10,5` must not become 105. The text alone can't tell a typed
  // `45,0` (the `,00` of `45,000` replaced by a comma) from `45,000` with two zeros deleted, hence
  // what the event says.
  const hasNewComma =
    BROUGHT_IN.includes(change.inputType ?? "") || (change.data?.includes(",") ?? false)
  const commas = (value: string) => value.split(",").length
  if (
    language === "en" &&
    !hasNewComma &&
    parseAmount(previous, language) !== null &&
    commas(text) <= commas(previous)
  ) {
    digits = digits.replaceAll(",", "")
  }
  // A leading zero is on the way to another number (`10 000` → `0 000` → `20 000`).
  if (/^0\d/.test(digits)) return { text, caret }
  if (parseAmount(digits, language) === null) return { text, caret }
  const grouped = groupAmount(digits, language)
  let end = afterDigits(grouped, digitsIn(text.slice(0, caret)))
  // Delete in front of a separator takes only the separator, and it is put back: the caret steps over
  // it, so that the next Delete takes a digit instead of the same separator again.
  if (change.inputType === "deleteContentForward" && digitsIn(text) === digitsIn(previous)) {
    while (end < grouped.length && !/\d/.test(grouped[end]!)) end++
  }
  return { text: grouped, caret: end }
}

const EDITS = ["insertText", "deleteContentBackward", "deleteContentForward", "deleteByCut"]

/**
 * The `beforeinput` of an amount field: when the edit would leave the thousands apart, the grouped
 * text is written instead, as one edit. Writing `input.value` afterwards would wipe the undo history
 * of the field, so that Ctrl+Z could not take the last change back.
 */
export function groupBeforeInput(event: InputEvent, language: Language): void {
  const input = event.target as HTMLInputElement
  const { inputType, data } = event
  // Without it (tests) `groupAmountInput` sets the value after the change.
  if (typeof document.execCommand !== "function" || !EDITS.includes(inputType)) return
  let start = input.selectionStart ?? input.value.length
  let end = input.selectionEnd ?? start
  if (start === end) {
    // Nothing selected: Backspace takes the character before the caret, Delete the one behind it.
    if (inputType === "deleteContentBackward") start = Math.max(0, start - 1)
    if (inputType === "deleteContentForward") end = Math.min(input.value.length, end + 1)
  }
  const inserted = inputType === "insertText" ? (data ?? "") : ""
  const text = input.value.slice(0, start) + inserted + input.value.slice(end)
  const next = groupTypedAmount(text, start + inserted.length, input.value, language, {
    inputType,
    data,
  })
  if (next.text === text) return
  event.preventDefault()
  input.select()
  document.execCommand("insertText", false, next.text)
  input.setSelectionRange(next.caret, next.caret)
}

/**
 * `groupTypedAmount` on the field itself, in its `onChange`, before the form reads the value: for
 * what `groupBeforeInput` does not take (paste, drop, autofill).
 */
export function groupAmountInput(
  event: ChangeEvent<HTMLInputElement>,
  previous: string,
  language: Language,
): void {
  const input = event.target
  const { inputType, data } = event.nativeEvent as Partial<InputEvent>
  // Undo and redo bring back a text that was grouped when it was written.
  if (inputType?.startsWith("history")) return
  const next = groupTypedAmount(
    input.value,
    input.selectionStart ?? input.value.length,
    previous,
    language,
    { inputType, data },
  )
  if (next.text === input.value) return
  input.value = next.text
  input.setSelectionRange(next.caret, next.caret)
}
