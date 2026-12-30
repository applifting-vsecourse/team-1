import { MAX_COST_AMOUNT_CZK } from "@/modules/economics/domain/cost-item"
import { ApiProperty } from "@nestjs/swagger"
import { IsInt, IsString, Max, Min } from "class-validator"

export class CancellationFeeRequestDto {
  @ApiProperty({
    description: "Whole CZK kept of the term",
    minimum: 1,
    maximum: MAX_COST_AMOUNT_CZK,
  })
  @IsInt()
  @Min(1)
  @Max(MAX_COST_AMOUNT_CZK)
  amountCzk!: number

  @ApiProperty({ format: "date", example: "2026-11-15", description: "The day the money was kept" })
  @IsString()
  date!: string
}
