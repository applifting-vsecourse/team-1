import { ApiProperty } from "@nestjs/swagger"
import { IsInt, Max, Min } from "class-validator"

export class PaymentPeriodRequestDto {
  @ApiProperty({ minimum: 1, maximum: 60, example: 10 })
  @IsInt()
  @Min(1)
  @Max(60)
  paymentPeriodDays!: number
}
