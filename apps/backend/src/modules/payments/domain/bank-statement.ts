import { createHash } from "node:crypto"
import { ApplicationTermStatus } from "@/modules/applications/domain/evaluation"
import { computeSummaryPayableAmount } from "@/modules/applications/domain/pricing"
import { parseVariableSymbol } from "@/modules/applications/domain/variable-symbol"

export type StatementRow = {
  /** The bank ID or a stable key with the occurrence number for mapped rows. */
  externalId: string
  /** `YYYY-MM-DD` */
  bookedOn: string
  /** Hundredths of CZK; negative = outgoing. */
  amountCents: number
  /** Currency code of the statement row; null when the bank leaves it unspecified. */
  currency: string | null
  variableSymbol: string | null
  counterpartyName: string | null
  message: string | null
}

export type ParsedStatement = {
  /** Incoming transactions (amount over 0). */
  incoming: StatementRow[]
  /** Outgoing transactions and zero amounts; not payments, so they are not stored. */
  ignoredCount: number
  /** Position of each incoming row among the records of the CSV text, parallel to `incoming`. */
  incomingRecords: number[]
  /** Position of each ignored row, for the copy of the statement with the result (US-561). */
  ignoredRecords: number[]
  /** Position of the header row. */
  headerRecord: number
}

/** The upload limit of the endpoint; the parser refuses more, so loops over the text stay bounded. */
export const MAX_STATEMENT_CHARS = 2_000_000

export class InvalidStatementError extends Error {}

const FIELD_ALIASES: Record<string, string> = {
  id: "id operace",
  date: "datum",
  amount: "objem",
  variableSymbol: "vs",
  name: "název protiúčtu",
  message: "zpráva pro příjemce",
}

const normalize = (value: string): string => value.trim().toLowerCase().replace(/\s+/g, " ")

/** Splits CSV text into rows of fields; honours quotes with doubled quotes, CRLF and LF. */
export function splitCsv(text: string, delimiter: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ""
  let quoted = false
  const length = Math.min(text.length, MAX_STATEMENT_CHARS)
  for (let i = 0; i < length; i++) {
    const char = text[i]
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        field += '"'
        i++
      } else if (char === '"') quoted = false
      else field += char
    } else if (char === '"') quoted = true
    else if (char === delimiter) {
      row.push(field)
      field = ""
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i++
      row.push(field)
      rows.push(row)
      row = []
      field = ""
    } else field += char
  }
  if (quoted) throw new InvalidStatementError("Unclosed quotation")
  if (field !== "" || row.length) {
    row.push(field)
    rows.push(row)
  }
  return rows
}

function currencyScope(label: string): "account" | "payment" | undefined {
  const words = normalize(label).split(/[^\p{L}]+/u)
  if (words.some((word) => /^(účtu|uctu|account)$/.test(word))) return "account"
  if (words.some((word) => /^(platby|transakce|payment|transaction)$/.test(word))) return "payment"
  return undefined
}

type CurrencyColumns = { all: number[]; selected: number[] }

function currencyColumns(headers: string[], amount: number): CurrencyColumns {
  const candidates: number[] = []
  headers.forEach((header, index) => {
    const name = normalize(header)
    if (index === amount || /\b(kurz|rate)\b/.test(name)) return
    if (/^(částka|castka|objem|amount)\s*(\(|v |in )/.test(name)) return
    if (/(?:^|[^\p{L}])(?:měna|měny|mena|meny|currency)(?:$|[^\p{L}])/u.test(name))
      candidates.push(index)
  })
  const scope = currencyScope(headers[amount])
  if (!scope) return { all: candidates, selected: candidates }
  const paired = candidates.filter((index) => currencyScope(headers[index]) === scope)
  const selected = paired.length
    ? paired
    : candidates.filter((index) => !currencyScope(headers[index]))
  return { all: candidates, selected }
}

function readCurrency(row: string[], { all, selected }: CurrencyColumns): string | null {
  let currency: string | null = null
  for (const index of selected) {
    const value = row[index]?.trim().toUpperCase()
    if (!value) continue
    if (!/^[A-Z]{3}$/.test(value) || (currency && currency !== value))
      throw new InvalidStatementError("Invalid or ambiguous currency")
    currency = value
  }
  // Only default to CZK when the bank gives no currency on either side of a conversion.
  if (!currency && all.some((index) => row[index]?.trim()))
    throw new InvalidStatementError("Currency does not match the amount column")
  return currency
}

type AutomaticHeader = {
  index: number
  columns: Record<string, number>
  currencies: CurrencyColumns
}

/** The row with the required columns, found below the preamble of the Fio export. */
function findHeader(rows: string[][]): AutomaticHeader | null {
  for (let i = 0; i < rows.length; i++) {
    const names = rows[i].map(normalize)
    const columns: Record<string, number> = {}
    for (const [key, name] of Object.entries(FIELD_ALIASES)) {
      const index = names.indexOf(name)
      if (index >= 0) columns[key] = index
    }
    if (
      columns.id !== undefined &&
      columns.date !== undefined &&
      columns.amount !== undefined &&
      columns.variableSymbol !== undefined
    ) {
      return { index: i, columns, currencies: currencyColumns(names, columns.amount) }
    }
  }
  return null
}

/** `1 443,50`, `1443.50`, `-1034` → hundredths; null when it is not a number. */
export function parseAmountCents(value: string): number | null {
  let cleaned = value
    .trim()
    .replace(/\s*CZK$/i, "")
    .replace(/\s/g, "")
  if (/^[+-]?\d{1,3}(,\d{3})+\.\d{1,2}$/.test(cleaned)) cleaned = cleaned.replace(/,/g, "")
  if (/^[+-]?\d{1,3}(\.\d{3})+,\d{1,2}$/.test(cleaned)) cleaned = cleaned.replace(/\./g, "")
  cleaned = cleaned.replace(",", ".")
  if (!/^[+-]?\d+(\.\d{1,2})?$/.test(cleaned)) return null
  return Math.round(Number(cleaned) * 100)
}

/** `15.05.2026` → `2026-05-15`; null for anything else or a date that does not exist. */
export function parseStatementDate(value: string): string | null {
  const text = value
    .trim()
    .replace(/[T ](?:[01]?\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/, "")
    .replace(/\//g, ".")
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text)
  if (iso) return parseStatementDate([iso[3], iso[2], iso[1]].join("."))
  const czech = /^(\d{1,2})\.\s?(\d{1,2})\.\s?(\d{4})$/.exec(text)
  if (!czech) return null
  const [day, month, year] = [Number(czech[1]), Number(czech[2]), Number(czech[3])]
  const date = new Date(Date.UTC(year, month - 1, day))
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  )
    return null
  return date.toISOString().slice(0, 10)
}

export type StatementColumns = {
  date: number
  amount: number
  variableSymbol: number
  payer?: number
  message?: number
  paymentId?: number
}

export type StatementPreview = { needsMapping: true; headers: string[]; rows: string[][] }

export function validateColumns(value: unknown, width: number): StatementColumns {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new InvalidStatementError()
  const required = ["date", "amount", "variableSymbol"]
  const allowed = [...required, "payer", "message", "paymentId"]
  const indices = Object.values(value) as unknown[]
  if (
    !required.every((key) => Object.keys(value).includes(key)) ||
    Object.keys(value).some((key) => !allowed.includes(key)) ||
    indices.some(
      (index) =>
        typeof index !== "number" || !Number.isInteger(index) || index < 0 || index >= width,
    ) ||
    new Set(indices).size !== indices.length
  )
    throw new InvalidStatementError()
  return value as StatementColumns
}

type CsvRecords = { rows: string[][]; delimiter: string }
type AutomaticCsv = CsvRecords & {
  kind: "automatic"
  fio: boolean
  header: AutomaticHeader
}
type GenericCsv = CsvRecords & {
  kind: "generic"
  index: number
  headers: string[]
  samples: string[][]
  headerHash: string
}

function isTransactionHeader(row: string[]): boolean {
  if (row.length < 3) return false
  const labels = row.map(normalize).filter(Boolean)
  if (labels.length < 3) return false
  if (labels.some((label) => parseStatementDate(label) || parseAmountCents(label) !== null))
    return false
  // Only skip account summaries. An account column can also be part of a transaction.
  const account = /^(účet|číslo účtu|account|account number)$/
  const metadata = /^(od|do|from|to|období|period|banka|bank|měna|currency|zůstatek|balance)$/
  if (!labels.some((label) => account.test(label))) return true
  return labels.some((label) => !account.test(label) && !metadata.test(label))
}

function populatedWidth(row: string[]): number {
  let width = row.length
  while (width && !row[width - 1].trim()) width--
  return width
}

function findGenericTable(text: string, rows: string[][]): CsvRecords & { index: number } {
  let best: (CsvRecords & { index: number; matches: number }) | undefined
  for (const delimiter of [";", ",", "\t", "|"]) {
    if (!text.includes(delimiter)) continue
    const records = delimiter === ";" ? rows : splitCsv(text, delimiter)
    // Choosing the header must not depend on the first payment being valid.
    const index = records.findIndex(isTransactionHeader)
    if (index < 0 || index === records.length - 1) continue
    // Free text may contain another delimiter, even in several consecutive records.
    // Exports sometimes pad only the header or only the payments with empty cells.
    const header = records[index]
    const minWidth = populatedWidth(header)
    let matches = 0
    for (let i = index + 1; i < records.length; i++) {
      const row = records[i]
      if (row.length >= minWidth && populatedWidth(row) <= header.length) matches++
    }
    if (!best || matches > best.matches || (matches === best.matches && index < best.index))
      best = { rows: records, delimiter, index, matches }
  }
  if (!best) throw new InvalidStatementError()
  return best
}

export function readStatement(input: string): AutomaticCsv | GenericCsv {
  if (input.length > MAX_STATEMENT_CHARS || input.includes("\0")) throw new InvalidStatementError()
  const text = input.replace(/^\uFEFF/, "")
  const rows = splitCsv(text, ";")
  const header = findHeader(rows)
  if (header) {
    // The short generic format shares Fio's four required labels.
    const fio =
      rows[header.index].some((value) => normalize(value) === "měna") ||
      rows.slice(0, header.index).some((row) => row.some((value) => /\bfio\b/i.test(value)))
    return { kind: "automatic", rows, header, delimiter: ";", fio }
  }
  const { rows: records, delimiter, index } = findGenericTable(text, rows)
  const headers = records[index].map((value) => value.trim())
  const samples = records
    .slice(index + 1)
    .filter((row) => row.some((value) => value.trim()))
    .slice(0, 3)
  if (!samples.length) throw new InvalidStatementError()
  const headerHash = createHash("sha256").update(JSON.stringify(headers)).digest("hex")
  return { kind: "generic", rows: records, index, headers, samples, headerHash, delimiter }
}

export function parseBankStatement(input: string | AutomaticCsv): ParsedStatement {
  const csv = typeof input === "string" ? readStatement(input) : input
  if (csv.kind !== "automatic") throw new InvalidStatementError()
  return parseStatementRows(csv.rows, csv.header.index, csv.header.columns, csv.header.currencies)
}

export function parseMappedStatement(csv: GenericCsv, mapping: StatementColumns): ParsedStatement {
  const { date, amount, variableSymbol, payer, message, paymentId } = mapping
  return parseStatementRows(
    csv.rows,
    csv.index,
    { date, amount, variableSymbol, name: payer, message, id: paymentId },
    currencyColumns(csv.headers, amount),
    true,
  )
}

function parseStatementRows(
  rows: string[][],
  headerIndex: number,
  columns: Record<string, number | undefined>,
  currencies: CurrencyColumns,
  mapped = false,
): ParsedStatement {
  const occurrences = new Map<string, number>()
  const lastMappedIndex = Math.max(
    ...Object.values(columns).filter((value): value is number => value !== undefined),
    currencies.all.reduce((last, index) => Math.max(last, index), -1),
  )
  const incoming: StatementRow[] = []
  const incomingRecords: number[] = []
  const ignoredRecords: number[] = []
  let ignoredCount = 0
  for (const [offset, row] of rows.slice(headerIndex + 1).entries()) {
    const record = headerIndex + 1 + offset
    if (row.every((cell) => cell.trim() === "")) continue
    if (mapped && row.length <= lastMappedIndex)
      throw new InvalidStatementError("Truncated statement record")
    const cell = (key: string): string =>
      columns[key] === undefined ? "" : (row[columns[key]] ?? "").trim()
    const bookedOn = parseStatementDate(cell("date"))
    const amountCents = parseAmountCents(cell("amount"))
    if (bookedOn === null || amountCents === null || amountCents > 2147483647)
      throw new InvalidStatementError(`Invalid row: ${row.join(";").slice(0, 80)}`)
    if (amountCents <= 0) {
      ignoredCount++
      ignoredRecords.push(record)
      continue
    }
    const currency = readCurrency(row, currencies)
    const symbol = cell("variableSymbol")
    const variableSymbol = /^\d{1,10}$/.test(symbol) ? String(Number(symbol)) : symbol || null
    const counterpartyName = cell("name") || null
    const message = cell("message") || null
    let externalId = cell("id")
    if (!externalId && !mapped) throw new InvalidStatementError("Missing payment ID")
    if (!externalId) {
      // Only payments without a bank ID need an occurrence number.
      const identity = [
        bookedOn,
        amountCents,
        variableSymbol,
        counterpartyName,
        message,
        currency ?? "CZK",
      ]
      const hash = createHash("sha256").update(JSON.stringify(identity)).digest("hex")
      const occurrence = (occurrences.get(hash) ?? 0) + 1
      occurrences.set(hash, occurrence)
      externalId = "csv:" + hash + ":" + occurrence
    }
    incoming.push({
      externalId,
      bookedOn,
      amountCents,
      currency,
      variableSymbol,
      counterpartyName,
      message,
    })
    incomingRecords.push(record)
  }
  return { incoming, ignoredCount, incomingRecords, ignoredRecords, headerRecord: headerIndex }
}

export type UnmatchedReason =
  "NO_VARIABLE_SYMBOL" | "UNKNOWN_VARIABLE_SYMBOL" | "UNSUPPORTED_CURRENCY" | "AMOUNT_NOT_WHOLE"

/** What matching needs to know about the application a variable symbol points to. */
export type MatchableApplication = {
  id: string
  terms: { termId: string; termNumber: number; status: ApplicationTermStatus; owedCzk: number }[]
}

/** The application found for a variable symbol, with what the copy of the statement says about it. */
export type FoundApplication = MatchableApplication & {
  number: number
}

export type MatchDecision =
  | {
      kind: "matched"
      applicationId: string
      /** Undefined = summary symbol, the payment is split over the confirmed terms. */
      termId?: string
      amountCzk: number
      /** The part of the amount above what is owed; 0 when none. */
      overpaidCzk: number
    }
  | { kind: "unmatched"; reason: UnmatchedReason; applicationId?: string }

/**
 * The unmatched reason of a match the automatic import could not have made (no variable symbol, one
 * that does not name this application, or a receipt that paid something else than the symbol names —
 * `Term.number` never changes, D-086), so it was assigned by hand; null when it could have.
 */
export function manualMatchReason(
  variableSymbol: string | null,
  applicationNumber: number,
  receipt: { isSummary: boolean | null; termNumber: number }[],
): UnmatchedReason | null {
  if (!variableSymbol) return "NO_VARIABLE_SYMBOL"
  const parsed = parseVariableSymbol(variableSymbol)
  const couldBeImported =
    parsed?.applicationNumber === applicationNumber &&
    receipt.every((row) =>
      parsed.termNumber === null ? row.isSummary : row.termNumber === parsed.termNumber,
    )
  return couldBeImported ? null : "UNKNOWN_VARIABLE_SYMBOL"
}

/**
 * Decides one incoming transaction. `findApplication` is looked up by the application number
 * inside the variable symbol (the repository restricts it to the event).
 */
export function decideMatch(
  row: Pick<StatementRow, "variableSymbol" | "amountCents" | "currency">,
  application: MatchableApplication | null,
): MatchDecision {
  // Amounts are whole CZK everywhere; a foreign currency is never taken at its nominal value.
  if (row.currency !== null && row.currency !== "CZK")
    return { kind: "unmatched", reason: "UNSUPPORTED_CURRENCY", applicationId: application?.id }
  if (!row.variableSymbol) return { kind: "unmatched", reason: "NO_VARIABLE_SYMBOL" }
  if (!application) return { kind: "unmatched", reason: "UNKNOWN_VARIABLE_SYMBOL" }
  const parsed = parseVariableSymbol(row.variableSymbol)
  if (!parsed) return { kind: "unmatched", reason: "UNKNOWN_VARIABLE_SYMBOL" }
  if (row.amountCents % 100 !== 0)
    return { kind: "unmatched", reason: "AMOUNT_NOT_WHOLE", applicationId: application.id }
  const amountCzk = row.amountCents / 100
  // D-088: money for a term without a debt (substitute, cancelled, paid) is an overpayment of that
  // application in the term, nothing is refused. So any term of the application can be paid.
  if (parsed.termNumber === null) {
    // D-087: the split skips archived (closed) terms; with none left the money has no place to go,
    // so it is left for the organizer instead of failing the whole import.
    if (application.terms.every((term) => term.status === "ARCHIVED"))
      return { kind: "unmatched", reason: "UNKNOWN_VARIABLE_SYMBOL", applicationId: application.id }
    // The same amount the split settles (confirmed debt only); the rest is the overpayment (D-088).
    const payable = computeSummaryPayableAmount(application.terms)
    return {
      kind: "matched",
      applicationId: application.id,
      amountCzk,
      overpaidCzk: Math.max(amountCzk - payable, 0),
    }
  }
  const term = application.terms.find((candidate) => candidate.termNumber === parsed.termNumber)
  if (!term)
    return { kind: "unmatched", reason: "UNKNOWN_VARIABLE_SYMBOL", applicationId: application.id }
  return {
    kind: "matched",
    applicationId: application.id,
    termId: term.termId,
    amountCzk,
    overpaidCzk: termOverpaymentCzk(amountCzk, term.owedCzk),
  }
}

/** Only the part of this payment above the outstanding debt counts towards the statement. */
export function termOverpaymentCzk(amountCzk: number, owedCzk: number): number {
  return Math.max(amountCzk - Math.max(owedCzk, 0), 0)
}
