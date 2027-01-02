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
  @ApiProperty() returned!: number
}

class TransportOverCapacityDto {
  @ApiProperty() count!: number
  @ApiProperty({ type: String, nullable: true }) termId!: string | null
}

export class AttentionResponseDto {
  @ApiProperty() toEvaluateCount!: number
  @ApiProperty() substituteCount!: number
  @ApiProperty() missingDocumentCount!: number
  @ApiProperty({
    type: String,
    nullable: true,
    description: "Earliest upcoming deadline of a required document",
  })
  nearestDocumentDue!: string | null
  @ApiProperty({ type: AttentionDebtDto }) debt!: AttentionDebtDto
  @ApiProperty() changeRequestCount!: number

  @ApiProperty({ type: EmailDeliveryIssueCountsDto })
  emailDeliveryIssues!: EmailDeliveryIssueCountsDto

  @ApiProperty({ type: TransportOverCapacityDto })
  transportOverCapacity!: TransportOverCapacityDto

  static fromDomain(
    data: Attention & {
      nearestDocumentDue: string | null
      emailDeliveryIssues: EmailDeliveryIssueCountsDto
      transportOverCapacity: TransportOverCapacityDto
    },
  ): AttentionResponseDto {
    return { ...data }
  }
}
