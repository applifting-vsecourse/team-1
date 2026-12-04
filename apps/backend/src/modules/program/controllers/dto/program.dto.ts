import {
  ApplicationProgram,
  EventProgram,
  ProgramCopyStrategy,
  ProgramInput,
  ProgramOverlap,
  TermInfo,
} from "@/modules/program/domain/program"
import { ApiProperty, ApiPropertyOptional, OmitType } from "@nestjs/swagger"
import { Transform } from "class-transformer"
import { IsIn, IsOptional, IsString, MaxLength, MinLength } from "class-validator"

const trim = ({ value }: { value: unknown }) => (typeof value === "string" ? value.trim() : value)

/** Everything is checked in the domain (`normalizeInput`), so a missing field is VALIDATION_FAILED. */
export class ProgramBlockRequestDto {
  @ApiProperty({ example: "2027-07-13", description: "A day of the term" })
  @IsOptional()
  @IsString()
  date?: string

  @ApiProperty({ example: "10:00", description: "HH:mm" })
  @IsOptional()
  @IsString()
  startTime?: string

  @ApiProperty({ example: "12:00", description: "HH:mm, after startTime" })
  @IsOptional()
  @IsString()
  endTime?: string

  @ApiProperty({ example: "Dílny", maxLength: 100 })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(100)
  name?: string

  @ApiPropertyOptional({ example: "Chata A–C", maxLength: 200 })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(200)
  place?: string

  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(2000)
  description?: string

  toInput(): Partial<ProgramInput> {
    return {
      date: this.date,
      startTime: this.startTime,
      endTime: this.endTime,
      name: this.name,
      place: this.place ?? null,
      description: this.description ?? null,
    }
  }
}

export class CreatedProgramBlockDto {
  @ApiProperty() id!: string
}

export class ProgramBlockDto {
  @ApiProperty() id!: string
  @ApiProperty({ example: "2027-07-13" }) date!: string
  @ApiProperty({ example: "10:00" }) startTime!: string
  @ApiProperty({ example: "12:00" }) endTime!: string
  @ApiProperty() name!: string
  @ApiProperty({ nullable: true, type: String }) place!: string | null
  @ApiProperty({ nullable: true, type: String }) description!: string | null
}

export class TermProgramDto implements TermInfo {
  @ApiProperty() termId!: string
  @ApiProperty({ nullable: true, type: String }) termName!: string | null
  @ApiProperty({ example: "2027-07-12" }) startsOn!: string
  @ApiProperty({ example: "2027-07-18" }) endsOn!: string
  @ApiProperty({ type: [ProgramBlockDto], description: "By day, then by time" })
  blocks!: ProgramBlockDto[]
}

export class EventProgramResponseDto implements EventProgram {
  @ApiProperty() eventName!: string
  @ApiProperty({ type: [TermProgramDto] }) terms!: TermProgramDto[]
}

export class ApplicationProgramResponseDto implements ApplicationProgram {
  @ApiProperty() participantName!: string
  @ApiProperty() eventName!: string
  @ApiProperty({
    type: [TermProgramDto],
    description: "Only the terms the participant is confirmed in",
  })
  terms!: TermProgramDto[]
}

export class ProgramCopyRequestDto {
  @ApiProperty({ description: "Term of the same event to copy the program from" })
  @IsString()
  @MinLength(1)
  sourceTermId!: string

  @ApiProperty({
    enum: ["ADD", "REPLACE"],
    description: "Keep the blocks the term already has and add the copies, or replace them",
  })
  @IsIn(["ADD", "REPLACE"])
  strategy!: ProgramCopyStrategy
}

export class ProgramDayCopyRequestDto extends ProgramCopyRequestDto {
  @ApiProperty({ example: "2027-07-13", description: "Day within the source term" })
  @IsString()
  sourceDate!: string

  @ApiProperty({ example: "2027-07-15", description: "Day within the target term" })
  @IsString()
  targetDate!: string
}

export class ProgramOverlapDto implements ProgramOverlap {
  @ApiProperty() startTime!: string
  @ApiProperty() endTime!: string
  @ApiProperty({ example: "2027-07-12" }) date!: string
  @ApiProperty({ description: "Name of the copied block" }) first!: string
  @ApiProperty({ description: "Name of the block it overlaps" }) second!: string
}

export class CopiedProgramBlockDto extends OmitType(ProgramBlockDto, ["id"] as const) {}
export class ProgramCopyResponseDto {
  @ApiProperty({ type: [CopiedProgramBlockDto] }) blocks!: CopiedProgramBlockDto[]
  @ApiProperty() copied!: number
  @ApiProperty({ description: "Source blocks from days the target term does not have" })
  skipped!: number
  @ApiProperty({ type: [ProgramOverlapDto] }) overlaps!: ProgramOverlapDto[]
}
