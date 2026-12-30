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
  /** Currency code of the statement row; null when the export has no such column. */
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

const CURRENCY_CODE = /^[A-Z]{3}$/i

function currencyColumn(rows: string[][], headerIndex: number, amount: number): number | undefined {
  const names = rows[headerIndex].map(normalize)
  const candidates = names.flatMap((name, index) => {
    if (index === amount || /\b(kurz|rate)\b/.test(name)) return []
    return /(?:^|[^\p{L}])(?:měna|měny|mena|meny|currency)(?:$|[^\p{L}])/u.test(name) ? [index] : []
  })
  if (candidates.length < 2) return candidates[0]

  // Several headings can mention currency. Prefer a column with actual codes,
  // but keep validating the declared currency even when all codes are malformed.
  const exact = candidates.find((index) => /^(měna|mena|currency)$/.test(names[index]))
  const withCodes = new Set<number>()
  for (let i = headerIndex + 1; i < rows.length; i++) {
    rows[i].forEach((value, index) => {
      if (CURRENCY_CODE.test(value.trim())) withCodes.add(index)
    })
  }
  if (exact !== undefined && withCodes.has(exact)) return exact
  return candidates.find((index) => withCodes.has(index)) ?? exact ?? candidates[0]
}

/** The row with the required columns, found below the preamble of the Fio export. */
function findHeader(rows: string[][]): { index: number; columns: Record<string, number> } | null {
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
      const currency = currencyColumn(rows, i, columns.amount)
      if (currency !== undefined) columns.currency = currency
      return { index: i, columns }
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
  header: { index: number; columns: Record<string, number> }
}
type GenericCsv = CsvRecords & {
  kind: "generic"
  index: number
  headers: string[]
  samples: string[][]
  headerHash: string
}

function isTransactionHeader(row: string[], next: string[] | undefined): boolean {
  if (row.length < 3 || row.length !== next?.length) return false
  const labels = row.map(normalize).filter(Boolean)
  if (labels.length < 3) return false
  if (labels.some((label) => parseStatementDate(label) || parseAmountCents(label) !== null))
    return false
  // A malformed first payment still belongs to the statement.
  const hasDate = labels.some((label) => /^(datum|date)\b/.test(label))
  const hasAmount = labels.some((label) => /^(částka|objem|amount)\b/.test(label))
  if (hasDate && hasAmount) return true
  // Account details can precede the payments in a separate table of reporting periods.
  const hasAccount = labels.some((label) =>
    /^(účet|číslo účtu|account|account number)$/.test(label),
  )
  const hasPeriod =
    labels.includes("období") ||
    labels.includes("period") ||
    (labels.includes("od") && labels.includes("do")) ||
    (labels.includes("from") && labels.includes("to"))
  if (hasAccount && hasPeriod) return false
  return next.some((value) => parseAmountCents(value) !== null || parseStatementDate(value))
}

export function readStatement(input: string): AutomaticCsv | GenericCsv {
  if (input.length > MAX_STATEMENT_CHARS || input.includes("\0")) throw new InvalidStatementError()
  const text = input.replace(/^\uFEFF/, "")
  const rows = splitCsv(text, ";")
  const header = findHeader(rows)
  if (header) {
    // The short generic format shares Fio's four required labels.
    const fio =
      header.columns.currency !== undefined ||
      rows.slice(0, header.index).some((row) => row.some((value) => /\bfio\b/i.test(value)))
    return { kind: "automatic", rows, header, delimiter: ";", fio }
  }
  for (const delimiter of [";", ",", "\t", "|"]) {
    const records = delimiter === ";" ? rows : splitCsv(text, delimiter)
    let index = records.findIndex((row, i) => isTransactionHeader(row, records[i + 1]))
    if (index < 0)
      index = records.findIndex((row) => row.length >= 3 && row.some((value) => value.trim()))
    const headers = records[index]?.map((value) => value.trim())
    if (!headers || headers.length < 3) continue
    const samples = records
      .slice(index + 1)
      .filter((row) => row.some((value) => value.trim()))
      .slice(0, 3)
    if (!samples.length) throw new InvalidStatementError()
    const headerHash = createHash("sha256").update(JSON.stringify(headers)).digest("hex")
    return {
      kind: "generic",
      rows: records,
      index,
      headers,
      samples,
      headerHash,
      delimiter,
    }
  }
  throw new InvalidStatementError()
}

export function parseBankStatement(input: string | AutomaticCsv): ParsedStatement {
  const csv = typeof input === "string" ? readStatement(input) : input
  if (csv.kind !== "automatic") throw new InvalidStatementError()
  return parseStatementRows(csv.rows, csv.header.index, csv.header.columns)
}

export function parseMappedStatement(csv: GenericCsv, mapping: StatementColumns): ParsedStatement {
  const { date, amount, variableSymbol, payer, message, paymentId } = mapping
  return parseStatementRows(
    csv.rows,
    csv.index,
    {
      date,
      amount,
      variableSymbol,
      name: payer,
      message,
      id: paymentId,
      currency: currencyColumn(csv.rows, csv.index, amount),
    },
    true,
  )
}

function parseStatementRows(
  rows: string[][],
  headerIndex: number,
  columns: Record<string, number | undefined>,
  mapped = false,
): ParsedStatement {
  const occurrences = new Map<string, number>()
  const lastMappedIndex = Math.max(
    ...Object.values(columns).filter((value): value is number => value !== undefined),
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
    const rawCurrency = cell("currency").toUpperCase()
    const currency = rawCurrency || null
    if (currency !== null && !CURRENCY_CODE.test(currency))
      throw new InvalidStatementError(`Invalid currency: ${currency.slice(0, 10)}`)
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
    overpaidCzk: Math.max(amountCzk - Math.max(term.owedCzk, 0), 0),
  }
}
