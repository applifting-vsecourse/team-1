import { ApiProperty } from "@nestjs/swagger"
import { IsInt, Max, Min } from "class-validator"

// The event and its period history store days as a PostgreSQL integer.
const MAX_PAYMENT_PERIOD_DAYS = 2_147_483_647

export class PaymentPeriodRequestDto {
  @ApiProperty({ minimum: 1, maximum: MAX_PAYMENT_PERIOD_DAYS, example: 10 })
  @IsInt()
  @Min(1)
  @Max(MAX_PAYMENT_PERIOD_DAYS)
  paymentPeriodDays!: number
}
