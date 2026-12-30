import { BillingDetailsDto } from "@/modules/events/controllers/dto/event-billing.dto"
import { EventFeeResponseDto } from "@/modules/events/controllers/dto/event-fee.response.dto"
import { ApiProperty } from "@nestjs/swagger"

const STATUSES = ["UNBILLED", "BILLED", "PAID"] as const
const FIELDS = ["name", "ico", "dic", "street", "postalCode", "city"] as const

export class AdminEventBillingDto {
  @ApiProperty({ enum: STATUSES }) status!: (typeof STATUSES)[number]
  @ApiProperty({
    type: String,
    format: "date",
    nullable: true,
    description: "The day it was billed or, once paid, the day it was paid.",
  })
  date!: string | null
  @ApiProperty({ type: String, nullable: true }) invoiceNumber!: string | null
  @ApiProperty({ type: Number, nullable: true, description: "Total with VAT, whole CZK." })
  totalCzk!: number | null
  @ApiProperty({ description: "The event has ended, is not free and is not billed yet." })
  canBill!: boolean
}

export class AdminOrganizationDto {
  @ApiProperty() organizationId!: string
  @ApiProperty() name!: string
  @ApiProperty({ type: String, format: "date-time" }) createdAt!: string
  @ApiProperty() organizerCount!: number
  @ApiProperty() eventCount!: number
  @ApiProperty() participants!: number
  @ApiProperty() feeCzk!: number
  @ApiProperty({ type: BillingDetailsDto, description: "Read only; the organizers fill them in." })
  billingDetails!: BillingDetailsDto
  @ApiProperty({
    enum: FIELDS,
    isArray: true,
    description: "Empty when the invoice can be issued.",
  })
  missingBilling!: (typeof FIELDS)[number][]
}

export class AdminOrganizationEventDto extends EventFeeResponseDto {
  @ApiProperty() eventId!: string
  @ApiProperty() name!: string
  @ApiProperty({ type: String, format: "date", nullable: true })
  firstTermStartsOn!: string | null
  @ApiProperty({
    type: AdminEventBillingDto,
    nullable: true,
    description: "Null for a free event.",
  })
  billing!: AdminEventBillingDto | null
}

export class AdminOrganizationDetailDto extends AdminOrganizationDto {
  @ApiProperty({ type: [AdminOrganizationEventDto] }) events!: AdminOrganizationEventDto[]
}
