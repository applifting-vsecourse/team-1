import { ApiProperty } from "@nestjs/swagger"
import { Type } from "class-transformer"
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsInt,
  IsObject,
  IsString,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
  ValidateNested,
} from "class-validator"

class GroupPlacementDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  applicationTermId!: string

  @ApiProperty({ type: String, nullable: true })
  @ValidateIf((_, value: unknown) => value !== null)
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  sourceRoomId!: string | null

  @ApiProperty()
  @IsBoolean()
  confirmLocked!: boolean
}

class GroupDestinationDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  termId!: string

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  roomId!: string

  @ApiProperty({ description: "Maximum number of approved extra beds in this room" })
  @IsInt()
  @Min(0)
  extraBeds!: number

  @ApiProperty({ type: [GroupPlacementDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(2000)
  @IsObject({ each: true })
  @ArrayUnique((placement: GroupPlacementDto | null) => placement?.applicationTermId)
  @ValidateNested({ each: true })
  @Type(() => GroupPlacementDto)
  placements!: GroupPlacementDto[]
}

export class RoomGroupAssignmentDto {
  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayMaxSize(2000)
  @IsString({ each: true })
  @MaxLength(100, { each: true })
  confirmedRoomIds!: string[]

  @ApiProperty({ type: [GroupDestinationDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(998)
  @IsObject({ each: true })
  @ArrayUnique((term: GroupDestinationDto | null) => term?.termId)
  @ValidateNested({ each: true })
  @Type(() => GroupDestinationDto)
  destinations!: GroupDestinationDto[]
}
