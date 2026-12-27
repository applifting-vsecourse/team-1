import { EventFeeResponseDto } from "@/modules/events/controllers/dto/event-fee.response.dto"
import { BillingSummary } from "@/modules/events/domain/billing-summary"
import { OrganizerFee } from "@/modules/events/services/event-billing.service"
import { ApiProperty } from "@nestjs/swagger"
import { IsInt, Min } from "class-validator"

export class MarkBilledDto {
  @ApiProperty({ minimum: 0 })
  @IsInt()
  @Min(0)
  expectedFeeCzk!: number
}

const STATUSES = ["UNBILLED", "BILLED", "PAID"] as const
const FIELDS = ["name", "ico", "dic", "street", "postalCode", "city"] as const

export class InvoiceAmountsDto {
  @ApiProperty({ description: "Fee without VAT, whole CZK." }) baseCzk!: number
  @ApiProperty({ description: "21 % VAT of the fee, rounded to whole CZK." }) vatCzk!: number
  @ApiProperty() totalCzk!: number
}

export class EventBillingDto implements BillingSummary {
  @ApiProperty({ enum: STATUSES }) status!: (typeof STATUSES)[number]
  @ApiProperty({ type: String, format: "date-time", nullable: true }) billedAt!: string | null
  @ApiProperty({ type: String, format: "date-time", nullable: true }) paidAt!: string | null
  @ApiProperty({ type: String, format: "date", nullable: true }) dueOn!: string | null
  @ApiProperty({
    type: String,
    nullable: true,
    description: "Year and sequence; also the variable symbol.",
  })
  invoiceNumber!: string | null
  @ApiProperty({ type: InvoiceAmountsDto, nullable: true }) amounts!: InvoiceAmountsDto | null
  @ApiProperty({ description: "Billed, and the organization's name and address are known." })
  invoiceAvailable!: boolean
  @ApiProperty({ enum: FIELDS, isArray: true, description: "What the invoice still lacks." })
  missingDetails!: (typeof FIELDS)[number][]
}

export class OrganizerEventBillingDto extends EventBillingDto {
  @ApiProperty({ description: "Account of the platform operator to pay the invoice to." })
  bankAccount!: string
  @ApiProperty({
    type: String,
    nullable: true,
    description: "QR Platba (SPAYD) of the total; only while billed and unpaid.",
  })
  paymentSpayd!: string | null
}

export class OrganizerEventFeeResponseDto extends EventFeeResponseDto {
  @ApiProperty({ type: OrganizerEventBillingDto }) billing!: OrganizerEventBillingDto

  static fromOrganizerFee({ fee, billing }: OrganizerFee): OrganizerEventFeeResponseDto {
    return { ...EventFeeResponseDto.fromDomain(fee), billing }
  }
}

export class BillingDetailsDto {
  @ApiProperty({ type: String, nullable: true }) name!: string | null
  @ApiProperty({ type: String, nullable: true, description: "Eight digits." }) ico!: string | null
  @ApiProperty({ type: String, nullable: true, description: "Two letters and 8–10 digits." })
  dic!: string | null
  @ApiProperty({ type: String, nullable: true }) street!: string | null
  @ApiProperty({ type: String, nullable: true, description: "Five digits, e.g. 110 00." })
  postalCode!: string | null
  @ApiProperty({ type: String, nullable: true }) city!: string | null
}

export class OrganizationBillingDetailsDto extends BillingDetailsDto {
  @ApiProperty({ enum: FIELDS, isArray: true, description: "What the invoice cannot do without." })
  missing!: (typeof FIELDS)[number][]
}
