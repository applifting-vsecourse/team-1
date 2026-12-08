import { IncomeItem } from "@/modules/economics/domain/income-item"
import { isoDate } from "@/shared/utils/iso-date"
import { ApiProperty } from "@nestjs/swagger"

export class IncomeItemDto {
  @ApiProperty() id!: string
  @ApiProperty() name!: string
  @ApiProperty({ description: "Whole CZK" }) amount!: number
  @ApiProperty({ format: "date" }) date!: string
  @ApiProperty({ enum: ["OTHER", "CANCELLATION_FEE"] }) kind!: IncomeItem["kind"]

  static fromDomain({ id, name, amount, date, kind }: IncomeItem): IncomeItemDto {
    return { id, name, amount, date: isoDate(date), kind }
  }
}
