import { RoomMoveDto } from "@/modules/events/controllers/dto/room-move.request.dto"
import { ApiProperty } from "@nestjs/swagger"
import { Type } from "class-transformer"
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsInstance,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  ValidateNested,
} from "class-validator"

export class RoomAssignmentLockDto {
  @ApiProperty()
  @IsBoolean()
  isLocked!: boolean

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  roomId!: string
}

export class ConfirmLockedAssignmentDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  confirmLocked?: boolean

  @ApiProperty({
    required: false,
    type: [String],
    description: "Rooms whose locks were confirmed for this change",
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(1998)
  @IsString({ each: true })
  @MaxLength(100, { each: true })
  confirmedRoomIds?: string[]
}

export class RoomAssignmentRequestDto extends ConfirmLockedAssignmentDto {
  @ApiProperty({ description: "Room of this term the participant goes to" })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  roomId!: string

  @ApiProperty({
    required: false,
    type: [String],
    description:
      "Other terms of the same application where the room of the same name gets the participant too, all or nothing",
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(999)
  @IsString({ each: true })
  alsoTermIds?: string[]

  @ApiProperty({
    required: false,
    description:
      "Knowingly confirmed: a full room gets one extra bed for the participant (in every room of alsoTermIds too) instead of a 409",
  })
  @IsOptional()
  @IsBoolean()
  confirmExtraBed?: boolean

  @ApiProperty({ required: false, description: "Expected assignments and consent for a room move" })
  @IsOptional()
  @IsInstance(RoomMoveDto)
  @ValidateNested()
  @Type(() => RoomMoveDto)
  move?: RoomMoveDto
}

class RoomAssignmentItemDto {
  @ApiProperty({ required: false, description: "Source room for a proposed move" })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  previousRoomId?: string

  @ApiProperty({ description: "Application in the term" })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  applicationTermId!: string

  @ApiProperty({ description: "Room of this term" })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  roomId!: string
}

export class RoomAssignmentsBulkRequestDto {
  @ApiProperty({ required: false, description: "Confirmed saving changes to published rooms" })
  @IsOptional()
  @IsBoolean()
  confirmPublished?: boolean

  @ApiProperty({ type: [RoomAssignmentItemDto], description: "A confirmed room proposal (US-147)" })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(2000)
  @ValidateNested({ each: true })
  @Type(() => RoomAssignmentItemDto)
  assignments!: RoomAssignmentItemDto[]
}

class RequirementsWarningReferenceDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  applicationTermId!: string

  @ApiProperty({ format: "uuid" })
  @IsUUID()
  warningId!: string
}

export class AcknowledgeRequirementsWarningsDto {
  @ApiProperty({ type: [RequirementsWarningReferenceDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(2000)
  @ValidateNested({ each: true })
  @Type(() => RequirementsWarningReferenceDto)
  warnings!: RequirementsWarningReferenceDto[]
}
