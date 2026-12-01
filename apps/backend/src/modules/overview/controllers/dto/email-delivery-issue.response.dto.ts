import { EmailDeliveryIssue } from "@/modules/overview/repositories/email-delivery-issues.repository"
import { ApiProperty } from "@nestjs/swagger"

export class EmailDeliveryIssueResponseDto implements EmailDeliveryIssue {
  @ApiProperty() id!: string
  @ApiProperty() applicationId!: string
  @ApiProperty() recipient!: string
  @ApiProperty({ type: String, nullable: true }) recipientName!: string | null
  @ApiProperty({ enum: ["FAILED", "UNCERTAIN"] }) status!: EmailDeliveryIssue["status"]
  @ApiProperty({ enum: ["APPLICATION_CHANGE", "TERM_CANCELLED", "PAYMENT_RECEIVED"] })
  template!: EmailDeliveryIssue["template"]
  @ApiProperty({ type: String, nullable: true }) applicationChangeKind!: string | null
  @ApiProperty() lastAttemptAt!: Date
}
