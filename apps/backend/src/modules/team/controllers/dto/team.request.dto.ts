import { TEAM_ALLERGIES_MAX_LENGTH } from "@/modules/team/domain/team-member"
import { Gender } from "@/shared/domain/gender"
import { ApiProperty } from "@nestjs/swagger"
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  ValidateIf,
} from "class-validator"

export class TeamRoomLockConfirmationDto {
  @ApiProperty({ required: false, type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @IsString({ each: true })
  confirmedRoomIds?: string[]
}

export class TeamMemberRequestDto extends TeamRoomLockConfirmationDto {
  @ApiProperty()
  @IsString()
  @MaxLength(200)
  name!: string

  @ApiProperty({ description: "Free text; the dialog only suggests the usual functions" })
  @IsString()
  @MaxLength(100)
  function!: string

  @ApiProperty({ required: false, nullable: true })
  @IsOptional()
  @ValidateIf((_, value) => value !== "")
  @IsEmail()
  @MaxLength(254)
  email?: string | null

  @ApiProperty({ required: false, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  phone?: string | null

  @ApiProperty({ enum: ["FEMALE", "MALE"] })
  @IsIn(["FEMALE", "MALE"])
  gender!: Gender

  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMaxSize(200)
  @IsString({ each: true })
  termIds!: string[]

  @ApiProperty({ required: false, type: [String] })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  mealOptionIds?: string[]

  @ApiProperty({ required: false, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(TEAM_ALLERGIES_MAX_LENGTH)
  allergies?: string | null
}

export class UpdateTeamMemberRequestDto extends TeamMemberRequestDto {
  @ApiProperty({
    required: false,
    nullable: true,
    type: String,
    description:
      "Version from the meals endpoint or null for a first entry. Omit both meal fields to keep the stored restrictions.",
  })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  mealsVersion?: string | null
}

export class TeamBedRequestDto extends TeamRoomLockConfirmationDto {
  @ApiProperty({ nullable: true, description: "Room of the term; null takes the bed away" })
  @ValidateIf((_, value) => value !== null)
  @IsString()
  roomId!: string | null

  @ApiProperty({
    required: false,
    description: "The organizer confirmed the warning that the bed exceeds the capacity",
  })
  @IsOptional()
  @IsBoolean()
  confirmOverCapacity?: boolean
}
