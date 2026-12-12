import { ApiProperty } from "@nestjs/swagger"
import { Matches } from "class-validator"

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

export class AdminFeesQueryDto {
  @ApiProperty({ example: "2027-01-01", description: "First day of the period, included." })
  @Matches(ISO_DATE)
  from!: string

  @ApiProperty({ example: "2027-12-31", description: "Last day of the period, included." })
  @Matches(ISO_DATE)
  to!: string
}
