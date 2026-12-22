import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger"
import { Type } from "class-transformer"
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsString,
  Matches,
  Max,
  Min,
  ValidateIf,
  ValidateNested,
} from "class-validator"

// The event and its period history store days as a PostgreSQL integer.
const MAX_PAYMENT_PERIOD_DAYS = 2_147_483_647

class TermPaymentDateDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  termId!: string

  @ApiProperty({ format: "date", example: "2027-07-12" })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  paymentDueOn!: string
}

export class PaymentPeriodRequestDto {
  @ApiPropertyOptional({ minimum: 1, maximum: MAX_PAYMENT_PERIOD_DAYS, example: 10 })
  @ValidateIf(
    (dto: PaymentPeriodRequestDto) =>
      dto.paymentDates === undefined || dto.paymentPeriodDays !== undefined,
  )
  @IsInt()
  @Min(1)
  @Max(MAX_PAYMENT_PERIOD_DAYS)
  paymentPeriodDays?: number

  @ApiPropertyOptional({ type: [TermPaymentDateDto], maxItems: 999 })
  @ValidateIf((dto: PaymentPeriodRequestDto) => dto.paymentDates !== undefined)
  @IsArray()
  @ArrayMaxSize(999)
  @IsObject({ each: true })
  @ArrayUnique((term: TermPaymentDateDto | null) => term?.termId)
  @ValidateNested({ each: true })
  @Type(() => TermPaymentDateDto)
  paymentDates?: TermPaymentDateDto[]
}
