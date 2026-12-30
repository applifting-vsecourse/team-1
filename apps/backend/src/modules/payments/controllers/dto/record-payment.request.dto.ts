import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger"
import { IsInt, IsOptional, IsString, IsUUID, Max, Min, ValidateIf } from "class-validator"

export class RecordPaymentRequestDto {
  @ApiProperty({
    description: "Stable UUID for this submission. Retrying it never adds a second receipt.",
  })
  @IsUUID("4")
  requestId!: string

  @ApiPropertyOptional({
    description: "Amount of this receipt in whole CZK. Omit to settle the remaining debt.",
    minimum: 1,
    maximum: 2147483647,
  })
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  amountCzk?: number

  @ApiPropertyOptional({
    description: "Term the payment is for. Omit to pay the summary of the application.",
  })
  @IsOptional()
  @IsString()
  termId?: string

  @ApiPropertyOptional({ description: "Bank transaction to reconcile with this receipt" })
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsString()
  bankTransactionId?: string
}
