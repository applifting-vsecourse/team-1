import { ApiProperty } from "@nestjs/swagger"
import { Transform } from "class-transformer"
import { ArrayMaxSize, IsArray, IsIn, IsOptional, Matches, MaxLength } from "class-validator"

export class UnassignRoomQueryDto {
  @ApiProperty({ required: false, enum: ["true", "false"] })
  @IsOptional()
  @IsIn(["true", "false"])
  confirmLocked?: "true" | "false"

  @ApiProperty({
    required: false,
    type: [String],
    description: "Rooms whose locks were confirmed, one query parameter per room",
  })
  @IsOptional()
  @Transform(({ value }) => (typeof value === "string" ? [value] : value))
  @IsArray()
  @ArrayMaxSize(1001)
  @Matches(/^[a-z0-9_-]+$/i, { each: true })
  @MaxLength(100, { each: true })
  confirmedRoomIds?: string[]
}
