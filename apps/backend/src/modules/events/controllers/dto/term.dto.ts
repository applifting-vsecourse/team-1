import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger"
import { Type } from "class-transformer"
import {
  ArrayMaxSize,
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
  ValidateNested,
} from "class-validator"

class TermPriceDto {
  @ApiProperty({ example: 6900, description: "Whole CZK per person for the whole term." })
  @IsInt()
  @Min(0)
  @Max(1_000_000)
  priceCzk!: number
}

export class TermDto extends TermPriceDto {
  @ApiProperty({
    example: "Letní turnus 1",
    required: false,
    nullable: true,
    description: "Optional; blank or missing means a term known by its dates only.",
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  name?: string | null

  @ApiProperty({ example: "2027-07-12", description: "ISO date." })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  startsOn!: string

  @ApiProperty({
    example: "2027-07-18",
    description: "ISO date, not before `startsOn` and at most one calendar year after it.",
  })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  endsOn!: string
}

export class NewTermDto extends TermDto {
  @ApiPropertyOptional({ format: "date", example: "2027-07-12" })
  @ValidateIf((dto: NewTermDto) => dto.paymentDueOn !== undefined)
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  paymentDueOn?: string
}

const registrationAtDocs = {
  example: "2027-06-21T09:00",
  description:
    "New launch time (Prague), required when the scheduled launch is not before the new start.",
}

const previousRegistrationAtDocs = {
  format: "date-time",
  example: "2027-06-28T07:00:00.000Z",
  description:
    "Required with `registrationAt`: the scheduled launch the new time was chosen against. A different one now is 409 REGISTRATION_SCHEDULE_CHANGED.",
}

/** A single term being added, moved or duplicated. */
export class TermWithLaunchDto extends NewTermDto {
  @ApiPropertyOptional(registrationAtDocs)
  @IsOptional()
  @IsString()
  registrationAt?: string

  @ApiPropertyOptional(previousRegistrationAtDocs)
  @ValidateIf((dto: TermWithLaunchDto) => dto.registrationAt !== undefined)
  @IsDateString({ strict: true })
  previousRegistrationAt?: string
}

export class CancelTermDto {
  @ApiPropertyOptional({ example: "Areál není v srpnovém termínu k dispozici" })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  reason?: string
}

export class DuplicateTermDto extends TermWithLaunchDto {
  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  includeExtraBeds?: boolean
}

export class TermSeriesDto {
  @ApiProperty({ type: [NewTermDto], minItems: 1, maxItems: 100 })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(100)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => NewTermDto)
  terms!: NewTermDto[]

  @ApiPropertyOptional(registrationAtDocs)
  @IsOptional()
  @IsString()
  registrationAt?: string

  @ApiPropertyOptional(previousRegistrationAtDocs)
  @ValidateIf((dto: TermSeriesDto) => dto.registrationAt !== undefined)
  @IsDateString({ strict: true })
  previousRegistrationAt?: string
}

export class BulkTermPriceDto extends TermPriceDto {
  @ApiProperty({ type: [String], minItems: 1, maxItems: 999, uniqueItems: true })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(999)
  @ArrayUnique()
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  termIds!: string[]
}
