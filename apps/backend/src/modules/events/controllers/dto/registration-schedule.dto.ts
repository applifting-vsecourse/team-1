import { ApiProperty } from "@nestjs/swagger"
import { IsString, ValidateIf } from "class-validator"

export class RegistrationScheduleDto {
  @ApiProperty({ type: String, nullable: true, example: "2027-06-01T09:00" })
  @ValidateIf((_dto, value) => value !== null)
  @IsString()
  scheduledFor!: string | null
}
