import { Locale } from "@/core/email/locale"
import { CostCategoryKey, costCategoryName } from "@/modules/economics/domain/cost-category"
import {
  CostCalculation,
  CostOverview,
  MAX_COST_AMOUNT_CZK,
} from "@/modules/economics/domain/cost-item"
import { ApiProperty } from "@nestjs/swagger"
import { Allow, IsOptional, IsString } from "class-validator"

/**
 * The shape only; the rules are in `checkNewCostItem`, so every broken one answers
 * with its own error code.
 */
export class CreateCostItemRequestDto {
  @ApiProperty({ example: "Pronájem areálu", description: "Required; trimmed" })
  @IsOptional()
  @IsString()
  name?: string

  @ApiProperty({ description: "A cost category of the event's organization" })
  @IsOptional()
  @IsString()
  categoryId?: string

  @ApiProperty({
    example: 45000,
    minimum: 0,
    maximum: MAX_COST_AMOUNT_CZK,
    description: "Fixed amount in whole CZK",
  })
  @Allow()
  amount?: number
}

export class CreatedCostItemResponseDto {
  @ApiProperty()
  id!: string
}

export class CostItemDto {
  @ApiProperty() id!: string
  @ApiProperty() name!: string
  @ApiProperty({ enum: ["FIXED"] }) calculation!: CostCalculation
  @ApiProperty() amount!: number
  @ApiProperty() plan!: number
  @ApiProperty({ description: "Amount counted into the result (D-211)" }) forecast!: number
}

export class CostCategoryGroupDto {
  @ApiProperty() id!: string
  @ApiProperty({ nullable: true, type: String }) defaultKey!: CostCategoryKey | null
  @ApiProperty({ description: "Default categories follow Accept-Language." }) name!: string
  @ApiProperty() forecast!: number
  @ApiProperty({ type: [CostItemDto] }) items!: CostItemDto[]
}

export class CostTotalDto {
  @ApiProperty() plan!: number
  @ApiProperty() forecast!: number
}

export class CostOverviewResponseDto {
  @ApiProperty() itemCount!: number
  @ApiProperty({ type: [CostCategoryGroupDto] }) categories!: CostCategoryGroupDto[]
  @ApiProperty({ type: CostTotalDto }) total!: CostTotalDto

  static fromDomain(overview: CostOverview, locale: Locale): CostOverviewResponseDto {
    return {
      itemCount: overview.itemCount,
      categories: overview.categories.map(({ category, forecast, items }) => ({
        id: category.id,
        defaultKey: category.defaultKey,
        name: costCategoryName(category, locale),
        forecast,
        items: items.map(({ id, name, calculation, amount, plan, forecast }) => ({
          id,
          name,
          calculation,
          amount,
          plan,
          forecast,
        })),
      })),
      total: overview.total,
    }
  }
}
