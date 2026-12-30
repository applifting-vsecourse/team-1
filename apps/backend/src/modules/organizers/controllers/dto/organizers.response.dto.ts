import { ApiProperty } from "@nestjs/swagger"

export class MemberDto {
  @ApiProperty() userId!: string
  @ApiProperty() name!: string
  @ApiProperty() email!: string
}

export class PendingInvitationDto {
  @ApiProperty() id!: string
  @ApiProperty() email!: string
}

export class OrganizersResponseDto {
  @ApiProperty({ type: [MemberDto] }) members!: MemberDto[]
  @ApiProperty({ type: [PendingInvitationDto] }) invitations!: PendingInvitationDto[]
}

export class InvitationDetailDto {
  @ApiProperty() existingAccount!: boolean
  @ApiProperty() email!: string
  @ApiProperty() organizationName!: string
  @ApiProperty({ type: String, nullable: true }) inviterName!: string | null
}
