import { EvaluationStatus } from "@/modules/applications/domain/evaluation"
import { Type } from "class-transformer"
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  ValidateNested,
} from "class-validator"

export class ParticipantTermChangeRequestDto {
  @IsArray()
  @ArrayMaxSize(999)
  @ArrayUnique()
  @IsString({ each: true })
  termIds!: string[]

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(999)
  @ArrayUnique()
  @IsString({ each: true })
  expectedCurrentTermIds?: string[]
}

class ExpectedTermOutcomeDto {
  @IsString()
  termId!: string

  @IsIn(["CONFIRMED", "WAITLISTED", "TO_EVALUATE"])
  status!: EvaluationStatus
}

export class ImmediateTermChangeRequestDto extends ParticipantTermChangeRequestDto {
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(999)
  @ArrayUnique((term: ExpectedTermOutcomeDto | null) => term?.termId)
  @ValidateNested({ each: true })
  @Type(() => ExpectedTermOutcomeDto)
  expectedOutcomes?: ExpectedTermOutcomeDto[]

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(999)
  @ArrayUnique((term: ExpectedTermOutcomeDto | null) => term?.termId)
  @ValidateNested({ each: true })
  @Type(() => ExpectedTermOutcomeDto)
  expectedRemovedTerms?: ExpectedTermOutcomeDto[]
}
