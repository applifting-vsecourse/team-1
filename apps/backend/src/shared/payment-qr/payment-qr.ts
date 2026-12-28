/**
 * QR Platba (SPAYD) for the invoice of the platform fee. The same format as the frontend's
 * `lib/payment-qr.ts` (participants' payments); a shared workspace package would need a build step
 * for both apps, so it is kept in step by the tests of both.
 */

/** Czech bank account number to IBAN for the ACC field of a QR Platba. */
export function czechIban(bankAccount: string): string | null {
  const normalized = bankAccount.replace(/\s/g, "").toUpperCase()
  if (/^CZ\d{22}$/.test(normalized)) return normalized

  const match = /^(?:(\d{1,6})-)?(\d{1,10})\/(\d{4})$/.exec(normalized)
  if (!match) return null
  const bban = match[3]! + (match[1] ?? "").padStart(6, "0") + match[2]!.padStart(10, "0")
  // ISO 13616: move CZ00 to the end, replace C/Z with 12/35 and calculate mod 97.
  let remainder = 0
  for (const digit of `${bban}123500`) remainder = (remainder * 10 + Number(digit)) % 97
  return `CZ${String(98 - remainder).padStart(2, "0")}${bban}`
}

/** SPAYD allows 60 characters of message in the limited set of ASCII; `*` separates fields. */
export function spaydMessage(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^\x20-\x7e]/g, "")
    .replace(/\*/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60)
    .trim()
}

/** `null` when there is nothing to pay or the account or symbol is unusable. */
export function paymentSpayd(input: {
  bankAccount: string
  amountCzk: number
  variableSymbol: string
  message?: string
}): string | null {
  const iban = czechIban(input.bankAccount)
  if (
    !iban ||
    !Number.isSafeInteger(input.amountCzk) ||
    input.amountCzk <= 0 ||
    !/^\d{1,10}$/.test(input.variableSymbol)
  ) {
    return null
  }
  const text = input.message ? spaydMessage(input.message) : ""
  return `SPD*1.0*ACC:${iban}*AM:${input.amountCzk}.00*CC:CZK*X-VS:${input.variableSymbol}${text ? `*MSG:${text}` : ""}`
}
