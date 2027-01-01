import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger"
import { Type } from "class-transformer"
import {
  ArrayUnique,
  IsArray,
  IsDateString,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  Min,
  ValidateNested,
} from "class-validator"

class ExpectedPaymentDueDto {
  @ApiProperty()
  @IsString()
  termId!: string

  @ApiProperty({ format: "date-time" })
  @IsDateString({ strict: true })
  dueAt!: string
}

export class CorrectPaymentRequestDto {
  @ApiProperty({ description: "Stable UUID of the replacement receipt." })
  @IsUUID("4")
  requestId!: string

  @ApiProperty({ minimum: 1, maximum: 2147483647 })
  @IsInt()
  @Min(1)
  @Max(2147483647)
  amountCzk!: number

  @ApiPropertyOptional({ description: "Omit for a summary payment; required for a refund." })
  @IsOptional()
  @IsString()
  termId?: string

  @ApiPropertyOptional({
    type: [ExpectedPaymentDueDto],
    description: "Renewed deadlines shown in the preview, for comparison only.",
  })
  @IsOptional()
  @IsArray()
  @ArrayUnique((item: ExpectedPaymentDueDto) => item?.termId)
  @ValidateNested({ each: true })
  @Type(() => ExpectedPaymentDueDto)
  expectedDueDates?: ExpectedPaymentDueDto[]
}
