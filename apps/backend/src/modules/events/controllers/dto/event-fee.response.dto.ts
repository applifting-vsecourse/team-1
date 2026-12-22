import {
  AdminFeeEvent,
  AdminFeeOrganization,
  AdminFees,
  EventFee,
} from "@/modules/applications/domain/event-fee"
import { ApiProperty } from "@nestjs/swagger"

const MODULES = ["base", "payments", "documentsLogistics", "economics"] as const

export class FeeModuleLineDto {
  @ApiProperty({ enum: MODULES }) module!: (typeof MODULES)[number]
  @ApiProperty({ description: "Price per participant in CZK, without VAT." }) priceCzk!: number
}

export class EventFeeResponseDto {
  @ApiProperty({ description: "Participants confirmed in at least one term, each counted once." })
  participants!: number
  @ApiProperty({ description: "Sum of the prices of the enabled modules, CZK without VAT." })
  pricePerParticipantCzk!: number
  @ApiProperty({ description: "Participants × price; 0 for the first event of the organization." })
  feeCzk!: number
  @ApiProperty({
    description:
      "The oldest remaining event is free only for organizations created from the launch of the offer (D-365).",
  })
  isFree!: boolean
  @ApiProperty({ type: [FeeModuleLineDto] }) modules!: FeeModuleLineDto[]

  static fromDomain(fee: EventFee): EventFeeResponseDto {
    return { ...fee }
  }
}

export class EventFeePreviewResponseDto {
  @ApiProperty({ type: EventFeeResponseDto })
  current!: EventFeeResponseDto

  @ApiProperty({ type: EventFeeResponseDto })
  proposed!: EventFeeResponseDto
}

export class AdminFeeEventDto extends EventFeeResponseDto {
  @ApiProperty() eventId!: string
  @ApiProperty() name!: string
  @ApiProperty({ description: "ISO date of the first term the event still offers." })
  firstTermStartsOn!: string

  static fromEvent(event: AdminFeeEvent): AdminFeeEventDto {
    return { ...event }
  }
}

export class AdminFeeOrganizationDto {
  @ApiProperty() organizationId!: string
  @ApiProperty() name!: string
  @ApiProperty() participants!: number
  @ApiProperty() feeCzk!: number
  @ApiProperty({ type: [AdminFeeEventDto] }) events!: AdminFeeEventDto[]

  static fromDomain(group: AdminFeeOrganization): AdminFeeOrganizationDto {
    return { ...group, events: group.events.map(AdminFeeEventDto.fromEvent) }
  }
}

export class AdminFeesResponseDto {
  @ApiProperty({ description: "Organizations with an event in the period." })
  organizationCount!: number
  @ApiProperty() eventCount!: number
  @ApiProperty({ description: "Events that are the first of their organization." })
  freeEventCount!: number
  @ApiProperty() participants!: number
  @ApiProperty({ description: "Total fee in CZK without VAT." }) feeCzk!: number
  @ApiProperty({ type: [AdminFeeOrganizationDto] }) organizations!: AdminFeeOrganizationDto[]

  static fromDomain(fees: AdminFees): AdminFeesResponseDto {
    return { ...fees, organizations: fees.organizations.map(AdminFeeOrganizationDto.fromDomain) }
  }
}
