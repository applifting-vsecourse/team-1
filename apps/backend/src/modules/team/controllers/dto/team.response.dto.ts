import type { Team, TeamMember, TeamMemberStay } from "@/modules/team/domain/team"
import { Gender } from "@/shared/domain/gender"
import { ApiProperty } from "@nestjs/swagger"

class TeamTermDto {
  @ApiProperty() id!: string
  @ApiProperty({ nullable: true, type: String }) name!: string | null
  @ApiProperty({ description: "ISO date" }) startsOn!: string
  @ApiProperty({ description: "ISO date" }) endsOn!: string
}

class TeamMealOptionDto {
  @ApiProperty() id!: string
  @ApiProperty() name!: string
}

class TeamMemberStayDto {
  @ApiProperty() teamMemberTermId!: string
  @ApiProperty() termId!: string
  @ApiProperty({ nullable: true, type: String }) roomId!: string | null
  @ApiProperty({ nullable: true, type: String }) roomName!: string | null
  @ApiProperty() roomIsLocked!: boolean
}

export class TeamMemberResponseDto {
  @ApiProperty() id!: string
  @ApiProperty() name!: string
  @ApiProperty() function!: string
  @ApiProperty({ nullable: true, type: String }) email!: string | null
  @ApiProperty({ nullable: true, type: String }) phone!: string | null
  @ApiProperty({ enum: ["FEMALE", "MALE"] }) gender!: Gender
  @ApiProperty({
    description:
      "Whether the member has meal restrictions; the restrictions themselves come from the member's meals route, which records the viewing.",
  })
  hasMealRestriction!: boolean
  @ApiProperty({ type: [TeamMemberStayDto] }) terms!: TeamMemberStay[]

  static fromDomain(member: TeamMember): TeamMemberResponseDto {
    const { mealOptionIds, allergies, ...rest } = member
    return { ...rest, hasMealRestriction: mealOptionIds.length > 0 || allergies !== null }
  }
}

export class TeamMemberMealsResponseDto {
  @ApiProperty({ type: [String] }) mealOptionIds!: string[]
  @ApiProperty({ nullable: true, type: String }) allergies!: string | null
}

export class TeamResponseDto {
  @ApiProperty({ type: [TeamTermDto] }) terms!: TeamTermDto[]
  @ApiProperty({ type: [TeamMealOptionDto] }) mealOptions!: TeamMealOptionDto[]
  @ApiProperty({ type: [TeamMemberResponseDto] }) members!: TeamMemberResponseDto[]

  static fromDomain(team: Team): TeamResponseDto {
    return {
      terms: team.terms,
      mealOptions: team.mealOptions,
      members: team.members.map(TeamMemberResponseDto.fromDomain),
    }
  }
}
