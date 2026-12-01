import { Attention } from "@/modules/overview/domain/attention"
import { ApiProperty } from "@nestjs/swagger"

class AttentionDebtDto {
  @ApiProperty() debtorCount!: number
  @ApiProperty() overdueCount!: number
  @ApiProperty() totalDebtCzk!: number
}

class EmailDeliveryIssueCountsDto {
  @ApiProperty() failed!: number
  @ApiProperty() uncertain!: number
}

export class AttentionResponseDto {
  @ApiProperty() toEvaluateCount!: number
  @ApiProperty() substituteCount!: number
  @ApiProperty({ type: AttentionDebtDto }) debt!: AttentionDebtDto
  @ApiProperty() changeRequestCount!: number

  @ApiProperty({ type: EmailDeliveryIssueCountsDto })
  emailDeliveryIssues!: EmailDeliveryIssueCountsDto

  static fromDomain(
    data: Attention & { emailDeliveryIssues: EmailDeliveryIssueCountsDto },
  ): AttentionResponseDto {
    return { ...data }
  }
}
