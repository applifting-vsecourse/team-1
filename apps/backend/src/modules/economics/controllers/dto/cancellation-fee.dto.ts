import { MAX_COST_AMOUNT_CZK } from "@/modules/economics/domain/cost-item"
import { ApiProperty } from "@nestjs/swagger"
import { IsInt, Max, Min } from "class-validator"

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
}
