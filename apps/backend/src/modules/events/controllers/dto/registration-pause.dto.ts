import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger"
import { IsBoolean, IsString, MaxLength, ValidateIf } from "class-validator"

export class RegistrationPauseDto {
  @ApiProperty()
  @IsBoolean()
  isPaused!: boolean

  @ApiPropertyOptional({ maxLength: 500 })
  @ValidateIf((_dto, value: unknown) => value !== undefined)
  @IsString()
  @MaxLength(500)
  note?: string
}
