import { Locale } from "@/core/email/locale"
import {
  CostCategoryKey,
  costCategoryName,
  CostCategoryUse,
  defaultCostCategories,
  ListedCostCategory,
} from "@/modules/economics/domain/cost-category"
import { ApiProperty } from "@nestjs/swagger"

class CostCategoryUseDto {
  @ApiProperty({ description: "Name of a cost item in the category" }) item!: string
  @ApiProperty({ description: "Name of its event" }) event!: string
}

export class CostCategoryResponseDto {
  @ApiProperty()
  id!: string

  @ApiProperty({
    enum: defaultCostCategories().map((category) => category.defaultKey),
    nullable: true,
    description: "Which default category this is; null for a category of the organizer's own.",
  })
  defaultKey!: CostCategoryKey | null

  @ApiProperty({ description: "Default categories follow Accept-Language." })
  name!: string

  @ApiProperty()
  position!: number

  @ApiProperty({
    type: CostCategoryUseDto,
    nullable: true,
    description: "The first item keeping the category from being removed; null when unused.",
  })
  usedBy!: CostCategoryUse | null

  static fromDomain(category: ListedCostCategory, locale: Locale): CostCategoryResponseDto {
    return {
      id: category.id,
      defaultKey: category.defaultKey,
      name: costCategoryName(category, locale),
      position: category.position,
      usedBy: category.usedBy,
    }
  }
}
