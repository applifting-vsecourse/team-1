import { ExpenseDto } from "@/modules/economics/controllers/dto/expense.dto"
import { CountedReserve } from "@/modules/economics/domain/cost-item"
import { MAX_RESERVE_AMOUNT_CZK } from "@/modules/economics/domain/reserve"
import { ApiProperty } from "@nestjs/swagger"
import { Allow, IsOptional, IsString } from "class-validator"

/** The shape only; the rules are in `checkReserve`, so every broken one has its own code. */
export class ReserveRequestDto {
  @ApiProperty({ required: false, description: "ID of the reserve being edited. Omit to create." })
  @IsOptional()
  @IsString()
  reserveId?: string

  @ApiProperty({
    required: false,
    minimum: 0,
    maximum: MAX_RESERVE_AMOUNT_CZK,
    description: "Amount shown when the edit dialog opened. Required with reserveId.",
  })
  @Allow()
  originalAmount?: number

  @ApiProperty({
    example: 20000,
    minimum: 0,
    maximum: MAX_RESERVE_AMOUNT_CZK,
    description: "Whole CZK",
  })
  @Allow()
  amount?: number
}

export class ReserveIdResponseDto {
  @ApiProperty() id!: string
}

class ReserveExpenseDto extends ExpenseDto {
  @ApiProperty() fromReserve!: boolean
  @ApiProperty({ nullable: true, type: String, description: "The item it was drawn for, if any" })
  costItemId!: string | null
}

export class ReserveDto {
  @ApiProperty() id!: string
  @ApiProperty({ description: "Whole CZK, set by the organizer" }) amount!: number
  @ApiProperty() plan!: number
  @ApiProperty({ description: "Sum of the draws" }) paid!: number
  @ApiProperty({ description: "Amount counted into the result (D-211, D-212)" }) forecast!: number
  @ApiProperty() remaining!: number
  @ApiProperty() overdrawn!: number
  @ApiProperty({ description: "Closed: counts only what was drawn" }) closed!: boolean
  @ApiProperty({ description: "How much a closed reserve came under its amount, else 0" })
  saved!: number
  @ApiProperty({ type: [ReserveExpenseDto], description: "Oldest day first" })
  expenses!: ReserveExpenseDto[]

  static fromDomain(reserve: CountedReserve): ReserveDto {
    const { id, amount, plan, paid, forecast, remaining, overdrawn, closed, saved } = reserve
    return {
      id,
      amount,
      plan,
      paid,
      forecast,
      remaining,
      overdrawn,
      closed,
      saved,
      expenses: reserve.expenses.map((expense) => ({
        ...ExpenseDto.fromDomain(expense),
        fromReserve: expense.fromReserve,
        costItemId: expense.costItemId,
      })),
    }
  }
}

export class ReserveSummaryDto {
  @ApiProperty({ description: "The reserve without the draws made for an item" }) forecast!: number
  @ApiProperty() paid!: number
}
