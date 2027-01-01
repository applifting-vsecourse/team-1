import { UnmatchedReason } from "@/modules/payments/domain/bank-statement"
import { StoredBankTransaction } from "@/modules/payments/repositories/bank-transactions.repository"
import { StatementImportResult } from "@/modules/payments/services/bank-statements.service"
import { ApiProperty } from "@nestjs/swagger"

export class StatementPreviewResponseDto {
  @ApiProperty({ enum: [true] }) needsMapping!: true
  @ApiProperty({ type: [String] }) headers!: string[]
  @ApiProperty({ type: "array", items: { type: "array", items: { type: "string" } } })
  rows!: string[][]
}

export class StatementImportResponseDto {
  @ApiProperty({ required: false, type: String, enum: ["fio", "saved", "mapped"] })
  source?: StatementImportResult["source"]
  @ApiProperty() matchedCount!: number
  @ApiProperty() matchedCzk!: number
  @ApiProperty({
    type: "array",
    items: {
      type: "object",
      required: ["id", "amountCents"],
      properties: { id: { type: "string" }, amountCents: { type: "integer" } },
    },
  })
  unmatchedTransactions!: { id: string; amountCents: number }[]
  @ApiProperty() unmatchedCount!: number
  @ApiProperty() unmatchedCzk!: number
  @ApiProperty({ description: "Matched payments above what the application owed" })
  overpaidCount!: number
  @ApiProperty() overpaidCzk!: number
  @ApiProperty({ description: "Already imported by an earlier upload, not counted again" })
  duplicateCount!: number
  @ApiProperty({ description: "Outgoing transactions, not payments" }) ignoredCount!: number
  @ApiProperty({
    description:
      "The uploaded CSV with one more column, the result of each row, in the request language (US-561)",
  })
  annotatedCsv!: string

  static fromDomain(result: StatementImportResult): StatementImportResponseDto {
    return { ...result }
  }
}

const REASONS: UnmatchedReason[] = [
  "NO_VARIABLE_SYMBOL",
  "UNKNOWN_VARIABLE_SYMBOL",
  "UNSUPPORTED_CURRENCY",
  "AMOUNT_NOT_WHOLE",
]

class UnmatchedTransactionDto {
  @ApiProperty() id!: string
  @ApiProperty({ description: "YYYY-MM-DD" }) bookedOn!: string
  @ApiProperty({ description: "Hundredths of the currency" }) amountCents!: number
  @ApiProperty({ description: "ISO currency code, CZK unless the statement says otherwise" })
  currency!: string
  @ApiProperty({ nullable: true, type: String }) variableSymbol!: string | null
  @ApiProperty({ nullable: true, type: String }) counterpartyName!: string | null
  @ApiProperty({ nullable: true, type: String }) message!: string | null
  @ApiProperty({ enum: REASONS }) reason!: UnmatchedReason
  @ApiProperty({
    nullable: true,
    type: String,
    description: "Previous assignment receipt for a reopened transaction",
  })
  previousReceiptId!: string | null
  @ApiProperty({
    nullable: true,
    type: String,
    description: "Application the symbol points to, if any",
  })
  applicationId!: string | null
  @ApiProperty({ nullable: true, type: String }) applicantName!: string | null
}

export class UnmatchedTransactionsResponseDto {
  @ApiProperty({ type: [UnmatchedTransactionDto] }) transactions!: UnmatchedTransactionDto[]

  static fromDomain(rows: StoredBankTransaction[]): UnmatchedTransactionsResponseDto {
    return {
      transactions: rows.map((row) => ({
        id: row.id,
        bookedOn: row.bookedOn.toISOString().slice(0, 10),
        amountCents: row.amountCents,
        currency: row.currency,
        variableSymbol: row.variableSymbol,
        counterpartyName: row.counterpartyName,
        message: row.message,
        reason: row.reason,
        previousReceiptId: row.previousReceiptId,
        applicationId: row.application?.id ?? null,
        applicantName: row.application
          ? `${row.application.firstName} ${row.application.lastName}`
          : null,
      })),
    }
  }
}
