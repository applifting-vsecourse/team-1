import { Gender } from "@/shared/domain/gender"
import { ApiProperty } from "@nestjs/swagger"

class NightResponseDto {
  @ApiProperty({ example: "2027-07-09" }) startsOn!: string
  @ApiProperty({ example: "2027-07-10" }) endsOn!: string
  @ApiProperty() occupied!: number
}

class StayChangeResponseDto {
  @ApiProperty() id!: string
  @ApiProperty() firstName!: string
  @ApiProperty() lastName!: string
  @ApiProperty({ enum: ["arrival", "departure"] }) kind!: "arrival" | "departure"
}

class RoomNightResponseDto {
  @ApiProperty({ example: "2027-07-09" }) startsOn!: string
  @ApiProperty() occupied!: number
  @ApiProperty({ type: [StayChangeResponseDto] }) changes!: StayChangeResponseDto[]
}

class RoomOccupancyResponseDto {
  @ApiProperty() id!: string
  @ApiProperty() name!: string
  @ApiProperty({ enum: ["FEMALE", "MALE"], nullable: true }) gender!: Gender | null
  @ApiProperty() beds!: number
  @ApiProperty({
    type: [RoomNightResponseDto],
    description: "In the same order as the report nights",
  })
  nights!: RoomNightResponseDto[]
}

export class NightlyOccupancyResponseDto {
  @ApiProperty({ description: "All room beds in this term, including extra beds" }) beds!: number
  @ApiProperty({ type: [NightResponseDto] }) nights!: NightResponseDto[]
  @ApiProperty({ type: [RoomOccupancyResponseDto] }) rooms!: RoomOccupancyResponseDto[]
}
