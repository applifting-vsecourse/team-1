import { ApiProperty } from "@nestjs/swagger"
import { IsEmail, IsNotEmpty, IsString, Matches, MaxLength, MinLength } from "class-validator"

export class InviteOrganizerDto {
  @ApiProperty({ example: "colleague@example.com" })
  @IsEmail()
  @MaxLength(200)
  email!: string
}

export class InvitationTokenDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  token!: string
}

export class AcceptInvitationDto extends InvitationTokenDto {
  @ApiProperty({ example: "Tomáš Beneš" })
  @IsString()
  @Matches(/\S/)
  @MaxLength(100)
  name!: string

  @ApiProperty()
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  password!: string
}
