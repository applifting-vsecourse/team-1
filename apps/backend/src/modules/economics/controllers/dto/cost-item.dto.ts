import { Locale } from "@/core/email/locale"
import { ExpenseDto, UnassignedExpensesDto } from "@/modules/economics/controllers/dto/expense.dto"
import { IncomeItemDto } from "@/modules/economics/controllers/dto/income-item.dto"
import { ReserveDto, ReserveSummaryDto } from "@/modules/economics/controllers/dto/reserve.dto"
import { CostCategoryKey, costCategoryName } from "@/modules/economics/domain/cost-category"
import {
  COST_CALCULATIONS,
  CostCalculation,
  CostOverview,
  isClosed,
  MAX_COST_AMOUNT_CZK,
  MAX_COST_QUANTITY,
} from "@/modules/economics/domain/cost-item"
import { Estimate } from "@/modules/economics/domain/estimate"
import { EventResult } from "@/modules/economics/domain/event-result"
import { IncomeItem } from "@/modules/economics/domain/income-item"
import { ApiProperty } from "@nestjs/swagger"
import { Type } from "class-transformer"
import { Allow, IsIn, IsInt, IsOptional, IsString, Min } from "class-validator"

/**
 * The shape only; the rules are in `checkCostItem`, so every broken one answers
 * with its own error code.
 */
export class CostItemRequestDto {
  @ApiProperty({ example: "Pronájem areálu", description: "Required; trimmed" })
  @IsOptional()
  @IsString()
  name?: string

  @ApiProperty({ description: "A cost category of the event's organization" })
  @IsOptional()
  @IsString()
  categoryId?: string

  @ApiProperty({ enum: COST_CALCULATIONS })
  @IsIn(COST_CALCULATIONS)
  calculation!: CostCalculation

  @ApiProperty({
    example: 45000,
    minimum: 0,
    maximum: MAX_COST_AMOUNT_CZK,
    description: "Whole CZK: the amount of a FIXED item, the unit price of a calculated one",
  })
  @Allow()
  amount?: number

  @ApiProperty({
    required: false,
    nullable: true,
    type: Number,
    example: 8,
    minimum: 0,
    maximum: MAX_COST_QUANTITY,
    description: "Whole number, required for PER_COUNT; ignored otherwise",
  })
  @Allow()
  quantity?: number | null
}

export class CostItemIdResponseDto {
  @ApiProperty()
  id!: string
}

export class CostClosingResponseDto {
  @ApiProperty({ description: "Signed change in event costs in CZK, zero on a repeated request." })
  forecastChange!: number
}

export class CostItemDto {
  @ApiProperty() id!: string
  @ApiProperty() name!: string
  @ApiProperty({ enum: COST_CALCULATIONS }) calculation!: CostCalculation
  @ApiProperty({ description: "The unit price of a calculated item" }) amount!: number
  @ApiProperty({ nullable: true, type: Number, description: "Only of PER_COUNT" })
  quantity!: number | null
  @ApiProperty({
    nullable: true,
    type: Number,
    description: "Only of PER_PARTICIPANT: confirmed and archived applications in terms (D-215)",
  })
  participantCount!: number | null
  @ApiProperty({ description: "Counted on read, not stored" }) plan!: number
  @ApiProperty({ description: "Sum of the expenses" }) paid!: number
  @ApiProperty({ description: "Amount counted into the result (D-211, D-212)" }) forecast!: number
  @ApiProperty({ description: "Closed: counts only what was paid; nothing can be changed" })
  closed!: boolean
  @ApiProperty({ description: "„Ušetřeno“: how much a closed item came under its plan, else 0" })
  saved!: number
  @ApiProperty({ type: [ExpenseDto], description: "Oldest day first" }) expenses!: ExpenseDto[]
}

export class CostCategoryGroupDto {
  @ApiProperty() id!: string
  @ApiProperty({ nullable: true, type: String }) defaultKey!: CostCategoryKey | null
  @ApiProperty({ description: "Default categories follow Accept-Language." }) name!: string
  @ApiProperty() plan!: number
  @ApiProperty() paid!: number
  @ApiProperty() forecast!: number
  @ApiProperty({ type: [CostItemDto] }) items!: CostItemDto[]
}

export class CostCategorySummaryDto {
  @ApiProperty() id!: string
  @ApiProperty({ description: "Default categories follow Accept-Language." }) name!: string
  @ApiProperty({ description: "Amount counted into the result (D-211)" }) forecast!: number
  @ApiProperty() paid!: number
}

export class CostTotalDto {
  @ApiProperty() plan!: number
  @ApiProperty() paid!: number
  @ApiProperty() forecast!: number
}

export class EventResultDto implements EventResult {
  @ApiProperty() collected!: number
  @ApiProperty({ description: "Collected payments plus outstanding debt on confirmed terms" })
  expectedIncome!: number
  @ApiProperty() expectedBalance!: number
  @ApiProperty({ description: "Income items, apart from the participants' payments" })
  otherIncome!: number
  @ApiProperty() costs!: number
  @ApiProperty() paid!: number
  @ApiProperty() remaining!: number
  @ApiProperty() balance!: number
  @ApiProperty() overpayments!: number
}

export class EstimateDto implements Estimate {
  @ApiProperty({
    nullable: true,
    type: Number,
    description: "Average price in whole CZK (D-216); null without any term",
  })
  averagePrice!: number | null
  @ApiProperty({ enum: ["PARTICIPATIONS", "TERMS"] }) priceSource!: Estimate["priceSource"]
  @ApiProperty({ description: "Beds of all terms that are not cancelled" }) capacity!: number
}

export class CostOverviewResponseDto {
  @ApiProperty() itemCount!: number
  @ApiProperty() hasUnassignedExpenses!: boolean
  @ApiProperty({ description: "Confirmed and archived applications in all terms (D-215)" })
  participantCount!: number
  @ApiProperty({ type: [CostCategoryGroupDto] }) categories!: CostCategoryGroupDto[]
  @ApiProperty({ type: UnassignedExpensesDto }) unassignedExpenses!: UnassignedExpensesDto
  @ApiProperty({
    type: [CostCategorySummaryDto],
    description: "Categories with costs, unassigned expenses included in Other (D-229)",
  })
  categorySummaries!: CostCategorySummaryDto[]
  @ApiProperty({
    type: ReserveSummaryDto,
    nullable: true,
    description:
      "Row of the budget reserve in the summaries: draws made for an item are in its category (D-388)",
  })
  reserveSummary!: ReserveSummaryDto | null
  @ApiProperty({ type: CostTotalDto, description: "Includes the reserve" }) total!: CostTotalDto
  @ApiProperty({ type: ReserveDto, nullable: true }) reserve!: ReserveDto | null

  @ApiProperty({ type: EventResultDto }) result!: EventResultDto

  @ApiProperty({ type: EstimateDto }) estimate!: EstimateDto

  @ApiProperty({ type: [IncomeItemDto], description: "Oldest day first" })
  incomes!: IncomeItemDto[]

  static fromDomain(
    overview: CostOverview & { result: EventResult; estimate: Estimate; incomes: IncomeItem[] },
    locale: Locale,
  ): CostOverviewResponseDto {
    return {
      itemCount: overview.itemCount,
      hasUnassignedExpenses: overview.hasUnassignedExpenses,
      participantCount: overview.participantCount,
      categories: overview.categories.map(({ category, plan, paid, forecast, items }) => ({
        id: category.id,
        defaultKey: category.defaultKey,
        name: costCategoryName(category, locale),
        plan,
        paid,
        forecast,
        items: items.map((item) => ({
          id: item.id,
          name: item.name,
          calculation: item.calculation,
          amount: item.amount,
          quantity: item.quantity,
          participantCount:
            item.calculation === "PER_PARTICIPANT" ? overview.participantCount : null,
          plan: item.plan,
          paid: item.paid,
          forecast: item.forecast,
          closed: isClosed(item),
          saved: item.saved,
          expenses: item.expenses.map(ExpenseDto.fromDomain),
        })),
      })),
      unassignedExpenses: {
        ...overview.unassignedExpenses,
        expenses: overview.unassignedExpenses.expenses.map(ExpenseDto.fromDomain),
      },
      categorySummaries: overview.categorySummaries.map(({ category, forecast, paid }) => ({
        id: category.id,
        name: costCategoryName(category, locale),
        forecast,
        paid,
      })),
      reserveSummary: overview.reserveSummary,
      total: overview.total,
      reserve: overview.reserve && ReserveDto.fromDomain(overview.reserve),
      result: overview.result,
      estimate: overview.estimate,
      incomes: overview.incomes.map(IncomeItemDto.fromDomain),
    }
  }
}

/** What the organizer saw in the dialog; the item is deleted only while it still holds (D-285). */
export class DeleteCostItemQueryDto {
  @ApiProperty({ example: 3, description: "Number of the item's expenses the organizer confirmed" })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  expenseCount!: number

  @ApiProperty({ example: 90000, description: "Their total in CZK the organizer confirmed" })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  expenseTotal!: number
}
