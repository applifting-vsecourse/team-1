import { MAX_COST_CATEGORY_NAME } from "@/modules/economics/domain/cost-category"
import { ApiProperty } from "@nestjs/swagger"
import { ArrayUnique, IsArray, IsNotEmpty, IsOptional, IsString, MaxLength } from "class-validator"

export class CostCategoryRequestDto {
  @ApiProperty({
    example: "Pojištění",
    maxLength: MAX_COST_CATEGORY_NAME,
    description: "Required; trimmed",
  })
  @IsOptional()
  @IsString()
  @MaxLength(MAX_COST_CATEGORY_NAME)
  name?: string
}

export class CostCategoryIdResponseDto {
  @ApiProperty()
  id!: string
}

export class CostCategoryOrderRequestDto {
  @ApiProperty({ type: [String], description: "Current order, excluding Other" })
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  previous!: string[]

  @ApiProperty({ type: [String], description: "Requested order, excluding Other" })
  @IsArray()
  @ArrayUnique()
  @IsString({ each: true })
  @IsNotEmpty({ each: true })
  ordered!: string[]
}
