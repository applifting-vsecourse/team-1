import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger"
import { IsBoolean, IsInt, IsOptional, IsString, IsUUID, Max, Min } from "class-validator"

export class RecordRefundRequestDto {
  @ApiProperty()
  @IsUUID("4")
  requestId!: string

  @ApiProperty({
    description: "Money already returned, in whole CZK",
    minimum: 1,
    maximum: 2147483647,
  })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  amountCzk!: number

  @ApiPropertyOptional({
    description: "Term the money is returned for. Required — a missing one is an error.",
  })
  @IsOptional()
  @IsString()
  termId?: string

  @ApiPropertyOptional({
    description:
      "The refund may also come out of the amount kept of a cancelled term, after its overpayment (D-392)",
  })
  @IsOptional()
  @IsBoolean()
  fromRetained?: boolean

  @ApiPropertyOptional({
    description:
      "Overpayment of the confirmed refund preview. Required with fromRetained; 409 REFUND_SPLIT_CHANGED when it no longer holds",
  })
  @IsOptional()
  @IsInt()
  expectedOverpaymentCzk?: number

  @ApiPropertyOptional({
    description: "Kept amount of the confirmed refund preview. Required with fromRetained",
  })
  @IsOptional()
  @IsInt()
  expectedRetainedCzk?: number
}
