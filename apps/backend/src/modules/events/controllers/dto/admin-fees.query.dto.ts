import { ApiProperty } from "@nestjs/swagger"
import { IsDateString, Matches } from "class-validator"

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

export class AdminFeesQueryDto {
  @ApiProperty({ example: "2027-01-01", description: "First day of the period, included." })
  @Matches(ISO_DATE)
  // The pattern checks the shape only; strict also refuses days that do not exist (2027-02-31).
  @IsDateString({ strict: true })
  from!: string

  @ApiProperty({ example: "2027-12-31", description: "Last day of the period, included." })
  @Matches(ISO_DATE)
  // The pattern checks the shape only; strict also refuses days that do not exist (2027-02-31).
  @IsDateString({ strict: true })
  to!: string
}
