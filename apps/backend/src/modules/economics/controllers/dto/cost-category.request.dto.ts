import { MAX_COST_CATEGORY_NAME } from "@/modules/economics/domain/cost-category"
import { ApiProperty } from "@nestjs/swagger"
import { IsOptional, IsString, MaxLength } from "class-validator"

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
