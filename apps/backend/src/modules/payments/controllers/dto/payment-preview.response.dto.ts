import { PaymentPreview } from "@/modules/applications/domain/payment-preview"
import { ApiProperty } from "@nestjs/swagger"

export class PaymentPreviewResponseDto implements PaymentPreview {
  @ApiProperty() paidCzk!: number
  @ApiProperty() debtCzk!: number
  @ApiProperty() overpaymentCzk!: number
  @ApiProperty() isOverpaymentIncrease!: boolean
}
