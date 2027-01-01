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
  Matches,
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
  // The preview sends UTC instants. Other ISO forms, e.g. week dates, cannot be parsed by Date.
  @Matches(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/)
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
