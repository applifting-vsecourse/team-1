import { ReconciliationCandidate } from "@/modules/payments/domain/payment-reconciliation"
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger"
import { Type } from "class-transformer"
import { IsInt, IsOptional, IsString, Max, Min } from "class-validator"

export class PaymentReconciliationQueryDto {
  @ApiProperty({ minimum: 1, maximum: 2147483647 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  amountCzk!: number

  @ApiPropertyOptional({ description: "Selected term. Omit for an application-wide receipt." })
  @IsOptional()
  @IsString()
  termId?: string
}

class PaymentReconciliationCandidateDto implements ReconciliationCandidate {
  @ApiProperty() id!: string
  @ApiProperty({ description: "YYYY-MM-DD" }) bookedOn!: string
  @ApiProperty() amountCents!: number
  @ApiProperty() variableSymbol!: string
  @ApiProperty({ nullable: true, type: String }) counterpartyName!: string | null
  @ApiProperty({ nullable: true, type: String }) message!: string | null
  @ApiProperty({ description: "Bank amount minus the recorded amount, in CZK cents" })
  differenceCents!: number
  @ApiProperty() isSummary!: boolean
}

export class PaymentReconciliationResponseDto {
  @ApiProperty({ type: [PaymentReconciliationCandidateDto] })
  transactions!: PaymentReconciliationCandidateDto[]
}
