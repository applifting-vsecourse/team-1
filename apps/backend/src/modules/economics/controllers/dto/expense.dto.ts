import { MAX_COST_AMOUNT_CZK } from "@/modules/economics/domain/cost-item"
import { Expense } from "@/modules/economics/domain/expense"
import { ReceiptMetadata } from "@/modules/economics/domain/expense-receipt"
import { isoDate } from "@/shared/utils/iso-date"
import { ApiProperty } from "@nestjs/swagger"
import {
  Allow,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
} from "class-validator"

/**
 * The shape only; the rules are in `checkExpense`, so every broken one answers
 * with its own error code.
 */
export class ExpenseRequestDto {
  @ApiProperty({
    example: 90000,
    minimum: 1,
    maximum: MAX_COST_AMOUNT_CZK,
    description: "Whole CZK, more than 0",
  })
  @Allow()
  amount?: number

  @ApiProperty({
    required: false,
    format: "date",
    example: "2026-11-20",
    description: "The day of the expense. A new one without it gets today's (Europe/Prague).",
  })
  @IsOptional()
  @IsString()
  date?: string

  @ApiProperty({ required: false, nullable: true, type: String, example: "Záloha na areál" })
  @IsOptional()
  @IsString()
  description?: string | null

  @ApiProperty({
    required: false,
    description: "Paid from the budget reserve: counted there, not in the item (D-388)",
  })
  @IsOptional()
  @IsBoolean()
  fromReserve?: boolean

  @ApiProperty({
    required: false,
    description: "Version at dialog open. Required for draws and changes of funding source.",
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  originalVersion?: string

  @ApiProperty({
    required: false,
    description: "Source when the edit dialog opened. Required to switch the funding source.",
  })
  @IsOptional()
  @IsBoolean()
  originalFromReserve?: boolean

  @ApiProperty({
    required: false,
    description: "Amount when opening an expense to edit a draw or its funding source.",
  })
  @IsOptional()
  @IsInt()
  originalAmount?: number

  @ApiProperty({
    required: false,
    description: "Original reserve of a draw, including when taking it out of that reserve.",
  })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  originalReserveId?: string

  @ApiProperty({ required: false, description: "Reserve shown when previewing a draw." })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  reserveId?: string

  @ApiProperty({
    required: false,
    description: "Signed balance in whole CZK before this draw, excluding the draw being edited.",
  })
  @IsOptional()
  @IsInt()
  reserveBalance?: number

  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  removeReceipt?: boolean

  @ApiProperty({ required: false, type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  removeReceiptIds?: string[]

  @ApiProperty({
    required: false,
    type: [String],
    description: "One stable UUID per upload, in multipart order. Requires draftKey on creation.",
  })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsUUID("4", { each: true })
  receiptKeys?: string[]

  @ApiProperty({
    required: false,
    type: [String],
    description: "Discarded selections from an earlier update attempt.",
  })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsUUID("4", { each: true })
  removeReceiptKeys?: string[]

  @ApiProperty({ required: false, description: "Stable key of a new expense across retries." })
  @IsOptional()
  @IsUUID("4")
  draftKey?: string
}

export class ExpenseIdResponseDto {
  @ApiProperty()
  id!: string
}

export class ExpenseDraftResponseDto {
  @ApiProperty({ description: "Stable expense ID for this draft, even before the write commits." })
  expectedId!: string

  @ApiProperty({
    type: String,
    nullable: true,
    description: "Null if never saved or since deleted.",
  })
  id!: string | null
}

export class CreatedExpenseResponseDto extends ExpenseIdResponseDto {
  @ApiProperty({ description: "How much the expense added to the costs of the event (D-211)" })
  forecastChange!: number

  @ApiProperty({
    required: false,
    description: "The expense was already recorded. This request added no costs.",
  })
  replayed?: boolean
}

class ReceiptMetadataDto implements ReceiptMetadata {
  @ApiProperty() id!: string
  @ApiProperty() fileName!: string
  @ApiProperty() contentType!: string
}

export class ExpenseDto {
  @ApiProperty() id!: string
  @ApiProperty({ description: "Version to send when editing or deleting this expense" })
  version!: string
  @ApiProperty() amount!: number
  @ApiProperty({ format: "date" }) date!: string
  @ApiProperty({ nullable: true, type: String }) description!: string | null
  @ApiProperty({ type: [ReceiptMetadataDto] }) receipts!: ReceiptMetadataDto[]
  @ApiProperty({ required: false, deprecated: true }) receiptFileName?: string
  @ApiProperty({ required: false, deprecated: true }) receiptContentType?: string

  static fromDomain(expense: Expense): ExpenseDto {
    const { id, amount, date, description, receipts, receiptFileName, receiptContentType } = expense
    return {
      id,
      version: expense.updatedAt.toISOString(),
      amount,
      date: isoDate(date),
      description,
      receipts,
      receiptFileName,
      receiptContentType,
    }
  }
}

export class UnassignedExpensesDto {
  @ApiProperty({ nullable: true, type: String, description: "Default Other category (D-229)" })
  categoryId!: string | null
  @ApiProperty() paid!: number
  @ApiProperty({ type: [ExpenseDto], description: "Oldest day first" }) expenses!: ExpenseDto[]
}
