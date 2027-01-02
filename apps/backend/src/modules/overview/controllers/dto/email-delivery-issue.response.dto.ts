import { EmailJobTemplate } from "@/generated/prisma/client"
import { EmailDeliveryIssue } from "@/modules/overview/repositories/email-delivery-issues.repository"
import { ApiProperty } from "@nestjs/swagger"

export class EmailDeliveryIssueResponseDto implements EmailDeliveryIssue {
  @ApiProperty() id!: string
  @ApiProperty() applicationId!: string
  @ApiProperty() recipient!: string
  @ApiProperty({ type: String, nullable: true }) recipientName!: string | null
  @ApiProperty({ enum: ["FAILED", "UNCERTAIN", "RETURNED"] }) status!: EmailDeliveryIssue["status"]
  @ApiProperty({ enum: Object.values(EmailJobTemplate) })
  template!: EmailDeliveryIssue["template"]
  @ApiProperty({ type: String, nullable: true }) applicationChangeKind!: string | null
  @ApiProperty({ description: "Return time for RETURNED, otherwise the last send attempt." })
  lastAttemptAt!: Date
}
