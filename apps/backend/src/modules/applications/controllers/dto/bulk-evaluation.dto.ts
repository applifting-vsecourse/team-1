import {
  BULK_EVALUATION_REST_CHOICES,
  BulkEvaluationRestChoice,
} from "@/modules/applications/domain/bulk-evaluation"
import {
  BulkEvaluationPreview,
  BulkEvaluationResult,
} from "@/modules/applications/services/bulk-evaluation.service"
import { ApiProperty } from "@nestjs/swagger"
import { Type } from "class-transformer"
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsObject,
  IsOptional,
  IsString,
  ValidateNested,
} from "class-validator"
import { BulkApplicationDto, BulkConfirmationRequestDto } from "./bulk-confirmation.dto"
import { GenderCapacityDto } from "./term-capacity.response.dto"

class ExpectedPlanDto {
  @ApiProperty({ type: [String], description: "Applications to confirm, in order of receipt" })
  @IsArray()
  @ArrayMaxSize(1000)
  @ArrayUnique()
  @IsString({ each: true })
  confirm!: string[]

  @ApiProperty({ type: [String], description: "Applications that do not fit, in order of receipt" })
  @IsArray()
  @ArrayMaxSize(1000)
  @ArrayUnique()
  @IsString({ each: true })
  rest!: string[]
}

export class BulkEvaluationRequestDto extends BulkConfirmationRequestDto {
  @ApiProperty({ type: ExpectedPlanDto })
  @IsObject()
  @ValidateNested()
  @Type(() => ExpectedPlanDto)
  expectedPlan!: ExpectedPlanDto

  @ApiProperty({
    enum: [...BULK_EVALUATION_REST_CHOICES],
    required: false,
    description:
      "What happens to the applications that do not fit: put them on the waitlist, reject them, or leave them waiting for evaluation. Required when some do not fit (400 EVALUATION_REST_REQUIRED).",
  })
  @IsOptional()
  @IsIn(BULK_EVALUATION_REST_CHOICES)
  rest?: BulkEvaluationRestChoice
}

class GenderBreakdownDto {
  @ApiProperty() total!: number
  @ApiProperty({ type: GenderCapacityDto }) byGender!: GenderCapacityDto
}

class EvaluationGroupDto extends GenderBreakdownDto {
  @ApiProperty({ type: [BulkApplicationDto], description: "In order of receipt" })
  applications!: BulkApplicationDto[]
}

export class BulkEvaluationPreviewResponseDto {
  @ApiProperty({ type: GenderBreakdownDto, description: "Still waiting for evaluation" })
  selected!: GenderBreakdownDto
  @ApiProperty({ type: EvaluationGroupDto, description: "Fit into the free beds" })
  confirm!: EvaluationGroupDto
  @ApiProperty({ type: EvaluationGroupDto, description: "Do not fit: the organizer chooses" })
  rest!: EvaluationGroupDto
  @ApiProperty({ type: GenderCapacityDto }) freePlaces!: GenderCapacityDto
  @ApiProperty({ description: "Shared rooms: one pool for both genders" }) isShared!: boolean

  static fromDomain(preview: BulkEvaluationPreview): BulkEvaluationPreviewResponseDto {
    return preview
  }
}

export class BulkEvaluationResponseDto {
  @ApiProperty({ type: [String], description: "In order of receipt" }) confirmed!: string[]
  @ApiProperty({ type: [String], description: "In order of receipt" }) waitlisted!: string[]
  @ApiProperty({ type: [String], description: "Rejected (Zrušená), in order of receipt" })
  rejected!: string[]
  @ApiProperty({
    type: [String],
    description:
      "Left as they were: no free bed, not waiting for evaluation in the term, or not of the event",
  })
  unchanged!: string[]

  static fromDomain(result: BulkEvaluationResult): BulkEvaluationResponseDto {
    return {
      confirmed: result.confirmed,
      waitlisted: result.waitlisted,
      rejected: result.rejected,
      unchanged: result.unchanged,
    }
  }
}
