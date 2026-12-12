import { parseVariableSymbol } from "@/modules/applications/domain/variable-symbol"
import { toPragueWallTime } from "@/shared/domain/prague-wall-time"

export type StatementPayment = {
  id: string
  amountCents: number
  bookedOn: Date
  currency: string
  variableSymbol: string | null
  counterpartyName: string | null
  message: string | null
}

export type ReconciliationWindow = {
  amountCents: number
  minimum: number
  maximum: number
  start: Date
  end: Date
}

export type ReconciliationSymbol = { applicationNumber: number; termNumbers: number[] }

export type ReconciliationCandidate = {
  id: string
  amountCents: number
  bookedOn: string
  variableSymbol: string
  counterpartyName: string | null
  message: string | null
  differenceCents: number
  isSummary: boolean
}

export function reconciliationWindow(amountCzk: number, recordedAt: Date): ReconciliationWindow {
  const day = toPragueWallTime(recordedAt).slice(0, 10)
  const start = new Date(`${day}T00:00:00Z`)
  const end = new Date(start)
  start.setUTCDate(start.getUTCDate() - 14)
  end.setUTCDate(end.getUTCDate() + 14)
  const amountCents = amountCzk * 100
  return {
    amountCents,
    minimum: amountCents - 100,
    maximum: amountCents + 100,
    start,
    end,
  }
}

export function reconciliationCandidate(
  row: StatementPayment,
  expectedSymbol: ReconciliationSymbol,
  window: ReconciliationWindow,
): ReconciliationCandidate | null {
  const { variableSymbol, amountCents, bookedOn } = row
  if (
    !variableSymbol ||
    row.currency !== "CZK" ||
    amountCents <= 0 ||
    amountCents < window.minimum ||
    amountCents > window.maximum ||
    bookedOn < window.start ||
    bookedOn > window.end
  )
    return null

  const parsed = parseVariableSymbol(variableSymbol)
  if (
    !parsed ||
    parsed.applicationNumber !== expectedSymbol.applicationNumber ||
    (parsed.termNumber !== null && !expectedSymbol.termNumbers.includes(parsed.termNumber))
  )
    return null

  return {
    id: row.id,
    amountCents,
    bookedOn: bookedOn.toISOString().slice(0, 10),
    variableSymbol,
    counterpartyName: row.counterpartyName,
    message: row.message,
    differenceCents: amountCents - window.amountCents,
    isSummary: parsed.termNumber === null,
  }
}

export function isManualReceiptId(receiptId: string): boolean {
  return /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(receiptId)
}

export function canReopenReconciliation(row: { status: string; reason: string | null }): boolean {
  return row.status === "MATCHED" && row.reason !== null
}
