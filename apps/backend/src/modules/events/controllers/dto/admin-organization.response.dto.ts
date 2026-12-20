import { EventFeeResponseDto } from "@/modules/events/controllers/dto/event-fee.response.dto"
import { ApiProperty } from "@nestjs/swagger"

export class AdminOrganizationDto {
  @ApiProperty() organizationId!: string
  @ApiProperty() name!: string
  @ApiProperty({ type: String, format: "date-time" }) createdAt!: string
  @ApiProperty() organizerCount!: number
  @ApiProperty() eventCount!: number
  @ApiProperty() participants!: number
  @ApiProperty() feeCzk!: number
}

export class AdminOrganizationEventDto extends EventFeeResponseDto {
  @ApiProperty() eventId!: string
  @ApiProperty() name!: string
  @ApiProperty({ type: String, format: "date", nullable: true })
  firstTermStartsOn!: string | null
}

export class AdminOrganizationDetailDto extends AdminOrganizationDto {
  @ApiProperty({ type: [AdminOrganizationEventDto] }) events!: AdminOrganizationEventDto[]
}
