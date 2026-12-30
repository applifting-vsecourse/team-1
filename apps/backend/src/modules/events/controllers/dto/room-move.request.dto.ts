import { ApiProperty } from "@nestjs/swagger"
import { Type } from "class-transformer"
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateIf,
  ValidateNested,
} from "class-validator"

class OtherTermMoveDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  termId!: string

  @ApiProperty({ type: String, nullable: true })
  @ValidateIf((_, value: unknown) => value !== null)
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  sourceRoomId!: string | null

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  destinationRoomId!: string

  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  confirmExtraBed?: boolean

  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  confirmLocked?: boolean
}

export class RoomMoveDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  sourceRoomId!: string

  @ApiProperty({ type: [OtherTermMoveDto] })
  @IsArray()
  @ArrayMaxSize(998)
  @IsObject({ each: true })
  @ArrayUnique((term: OtherTermMoveDto | null) => term?.termId)
  @ValidateNested({ each: true })
  @Type(() => OtherTermMoveDto)
  otherTerms!: OtherTermMoveDto[]
}
