import { ApiProperty } from "@nestjs/swagger"

class NightResponseDto {
  @ApiProperty({ example: "2027-07-09" }) startsOn!: string
  @ApiProperty({ example: "2027-07-10" }) endsOn!: string
  @ApiProperty() occupied!: number
}

export class NightlyOccupancyResponseDto {
  @ApiProperty({ description: "All room beds in this term, including extra beds" }) beds!: number
  @ApiProperty({ type: [NightResponseDto] }) nights!: NightResponseDto[]
}
