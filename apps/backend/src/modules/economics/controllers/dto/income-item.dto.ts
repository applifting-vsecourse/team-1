import { MAX_COST_AMOUNT_CZK } from "@/modules/economics/domain/cost-item"
import { IncomeItem } from "@/modules/economics/domain/income-item"
import { isoDate } from "@/shared/utils/iso-date"
import { ApiProperty } from "@nestjs/swagger"
import { Allow, IsOptional, IsString } from "class-validator"

export class IncomeItemDto {
  @ApiProperty() id!: string
  @ApiProperty() name!: string
  @ApiProperty({ description: "Whole CZK" }) amount!: number
  @ApiProperty({ format: "date" }) date!: string
  @ApiProperty({ enum: ["OTHER", "CANCELLATION_FEE"] }) kind!: IncomeItem["kind"]

  static fromDomain({ id, name, amount, date, kind }: IncomeItem): IncomeItemDto {
    return { id, name, amount, date: isoDate(date), kind }
  }
}

/**
 * The shape only; the rules are in `checkIncomeItem`, so every broken one answers with its own
 * error code.
 */
export class IncomeItemRequestDto {
  @ApiProperty({ example: "Dotace obce" })
  @IsOptional()
  @IsString()
  name?: string

  @ApiProperty({
    example: 20000,
    minimum: 1,
    maximum: MAX_COST_AMOUNT_CZK,
    description: "Whole CZK, more than 0",
  })
  @Allow()
  amount?: number

  @ApiProperty({ format: "date", example: "2026-11-15", description: "The day the money came" })
  @IsOptional()
  @IsString()
  date?: string
}

export class IncomeItemIdResponseDto {
  @ApiProperty() id!: string
}
