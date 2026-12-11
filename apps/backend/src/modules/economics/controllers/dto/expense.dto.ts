import { MAX_COST_AMOUNT_CZK } from "@/modules/economics/domain/cost-item"
import { Expense } from "@/modules/economics/domain/expense"
import { isoDate } from "@/shared/utils/iso-date"
import { ApiProperty } from "@nestjs/swagger"
import { Allow, IsBoolean, IsOptional, IsString } from "class-validator"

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

  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  removeReceipt?: boolean
}

export class ExpenseIdResponseDto {
  @ApiProperty()
  id!: string
}

export class CreatedExpenseResponseDto extends ExpenseIdResponseDto {
  @ApiProperty({ description: "How much the expense added to the costs of the event (D-211)" })
  forecastChange!: number
}

export class ExpenseDto {
  @ApiProperty() id!: string
  @ApiProperty() amount!: number
  @ApiProperty({ format: "date" }) date!: string
  @ApiProperty({ nullable: true, type: String }) description!: string | null
  @ApiProperty({ required: false }) receiptFileName?: string
  @ApiProperty({ required: false }) receiptContentType?: string

  static fromDomain(expense: Expense): ExpenseDto {
    const { id, amount, date, description, receiptFileName, receiptContentType } = expense
    return { id, amount, date: isoDate(date), description, receiptFileName, receiptContentType }
  }
}

export class UnassignedExpensesDto {
  @ApiProperty({ nullable: true, type: String, description: "Default Other category (D-229)" })
  categoryId!: string | null
  @ApiProperty() paid!: number
  @ApiProperty({ type: [ExpenseDto], description: "Oldest day first" }) expenses!: ExpenseDto[]
}
