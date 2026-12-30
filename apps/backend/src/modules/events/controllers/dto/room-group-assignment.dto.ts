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

// Group moves use the same request bounds as bulk assignments and single-person moves.
const MAX_GROUP_PLACEMENTS_PER_TERM = 2000 // Bounds the work in one term, including extra beds.
const MAX_GROUP_ROOM_CONFIRMATIONS = 2000 // One distinct lock ID per room, shared across terms.
const MAX_OTHER_TERMS = 998 // Term numbers range from 1 to 999, including the source term.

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

  @ApiProperty({ type: [GroupPlacementDto], maxItems: MAX_GROUP_PLACEMENTS_PER_TERM })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_GROUP_PLACEMENTS_PER_TERM)
  @IsObject({ each: true })
  @ArrayUnique((placement: GroupPlacementDto | null) => placement?.applicationTermId)
  @ValidateNested({ each: true })
  @Type(() => GroupPlacementDto)
  placements!: GroupPlacementDto[]
}

export class RoomGroupAssignmentDto {
  @ApiProperty({ type: [String], maxItems: MAX_GROUP_ROOM_CONFIRMATIONS })
  @IsArray()
  @ArrayMaxSize(MAX_GROUP_ROOM_CONFIRMATIONS)
  @IsString({ each: true })
  @MaxLength(100, { each: true })
  confirmedRoomIds!: string[]

  @ApiProperty({ type: [GroupDestinationDto], maxItems: MAX_OTHER_TERMS })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_OTHER_TERMS)
  @IsObject({ each: true })
  @ArrayUnique((term: GroupDestinationDto | null) => term?.termId)
  @ValidateNested({ each: true })
  @Type(() => GroupDestinationDto)
  destinations!: GroupDestinationDto[]
}
