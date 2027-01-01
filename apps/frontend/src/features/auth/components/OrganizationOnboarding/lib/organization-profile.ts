import { z } from "zod"

const bankAccountPattern = /^(?:\d{1,6}-)?\d{1,10}\/\d{4}$/

export function isValidContactEmail(value: string): boolean {
  return z.string().email().safeParse(value.trim()).success
}

/** A Czech account number with its bank code, optionally with a prefix. */
export function isValidBankAccount(value: string): boolean {
  return bankAccountPattern.test(value.trim())
}
