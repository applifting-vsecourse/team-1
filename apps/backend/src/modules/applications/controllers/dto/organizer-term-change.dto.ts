import { ApplicationTermStatus } from "@/modules/applications/domain/evaluation"
import { TermChangeImpact } from "@/modules/applications/domain/organizer-term-change"
import { WithdrawalImpact } from "@/modules/applications/domain/organizer-withdrawal"
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger"
import { Transform, Type } from "class-transformer"
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  ValidateIf,
  ValidateNested,
} from "class-validator"

export class OrganizerTermChangeRequestDto {
  @ApiProperty({
    type: [String],
    description: "Final selection, or only the requested additions when addOnly is true",
  })
  @IsArray()
  @ArrayMaxSize(999)
  @ArrayUnique()
  @IsString({ each: true })
  termIds!: string[]

  @ApiPropertyOptional({
    description: "Confirm knowingly even though a new term has no free bed of the gender.",
  })
  @IsOptional()
  @IsBoolean()
  confirmOverCapacity?: boolean

  @ApiPropertyOptional({ description: "Add or restore terms without removing any existing term" })
  @IsOptional()
  @IsBoolean()
  addOnly?: boolean
}

export class OrganizerTermChangePreviewQueryDto {
  @ApiProperty({ type: [String], description: "Comma-separated ids of the terms to end up in" })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === "string" ? value.split(",").filter((id) => id !== "") : value,
  )
  @IsArray()
  @ArrayMaxSize(999)
  @ArrayUnique()
  @IsString({ each: true })
  termIds!: string[]
}

export class OrganizerTermSelectionPreviewQueryDto extends OrganizerTermChangePreviewQueryDto {
  @ApiPropertyOptional({ enum: ["true"], description: "Preview an addition or restoration" })
  @IsOptional()
  @IsIn(["true"])
  addOnly?: "true"
}

class AddedTermImpactDto {
  @ApiProperty() termId!: string
  @ApiProperty() priceCzk!: number
  @ApiProperty({ description: "Already paid in the term (a reactivated one keeps its payments)" })
  paidCzk!: number
  @ApiProperty({ description: "Debt left in the term; an overpaid one counts as zero" })
  toPayCzk!: number
  @ApiProperty({
    description: "Overpayment on the added term when previous payments exceed its price",
  })
  overpaymentCzk!: number
  @ApiProperty({ description: "A bed of the applicant's gender is free" }) fits!: boolean
  @ApiProperty({ description: "Beds the applicant's gender can use in the term" })
  genderCapacity!: number
  @ApiProperty({ description: "Free beds for the applicant's gender; below 1 = does not fit" })
  genderFree!: number
}

class RemovedTermImpactDto {
  @ApiProperty() termId!: string
  @ApiProperty() paidCzk!: number
  @ApiProperty() overpaymentCzk!: number
}

export class OrganizerTermChangePreviewResponseDto {
  @ApiProperty({ enum: ["FEMALE", "MALE"] }) gender!: "FEMALE" | "MALE"
  @ApiProperty() newPriceCzk!: number
  @ApiProperty() amountToPayCzk!: number
  @ApiProperty() overpaymentCzk!: number
  @ApiProperty({ type: [AddedTermImpactDto] }) added!: AddedTermImpactDto[]
  @ApiProperty({ type: [RemovedTermImpactDto] }) removed!: RemovedTermImpactDto[]

  static fromDomain(impact: TermChangeImpact): OrganizerTermChangePreviewResponseDto {
    return impact
  }
}

export class OrganizerTermChangeResponseDto {
  @ApiProperty({ description: "False when the selection did not differ from the current one" })
  changed!: boolean
  @ApiProperty() changedAt!: string
  @ApiProperty({ nullable: true, type: String }) changedByName!: string | null
}

export class OrganizerTermOptionDto {
  @ApiProperty() id!: string
  @ApiProperty({ nullable: true, type: String }) name!: string | null
  @ApiProperty() startsOn!: string
  @ApiProperty() endsOn!: string
  @ApiProperty({ description: "The application is in the term now" }) selected!: boolean
  @ApiProperty({ description: "The term is eligible to add or restore" }) canAdd!: boolean
}

class ExpectedSubstituteDto {
  @ApiProperty() @IsString() termId!: string
  @ApiProperty({ nullable: true, type: String })
  @ValidateIf((_, v) => v !== null)
  @IsString()
  applicationId!: string | null
}

export class OrganizerWithdrawalRequestDto {
  @ApiProperty({ type: [String], description: "Terms the participant is withdrawn from (US-32)" })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(999)
  @ArrayUnique()
  @IsString({ each: true })
  termIds!: string[]

  @ApiPropertyOptional({
    type: [ExpectedSubstituteDto],
    description:
      "Substitute per term the organizer saw in the preview (null: nobody). When the waitlist has changed since, the withdrawal is refused with 409 WITHDRAWAL_SUBSTITUTE_CHANGED.",
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(999)
  @ValidateNested({ each: true })
  @Type(() => ExpectedSubstituteDto)
  expectedSubstitutes?: ExpectedSubstituteDto[]
}

class WithdrawalSubstituteDto {
  @ApiProperty() applicationId!: string
  @ApiProperty() firstName!: string
  @ApiProperty() lastName!: string
}

class WithdrawalTermImpactDto {
  @ApiProperty() termId!: string
  @ApiProperty({ enum: ["TO_EVALUATE", "CONFIRMED", "WAITLISTED", "CANCELLED", "ARCHIVED"] })
  status!: ApplicationTermStatus
  @ApiProperty() isWithdrawn!: boolean
  @ApiProperty({ description: "False for a waitlisted or not yet evaluated term" })
  hasFinancialImpact!: boolean
  @ApiProperty() paidCzk!: number
  @ApiProperty({ description: "Debt of the term after the withdrawal" }) debtCzk!: number
  @ApiProperty({ description: "Overpayment of the term after the withdrawal" })
  overpaymentCzk!: number
  @ApiProperty({
    nullable: true,
    type: WithdrawalSubstituteDto,
    description:
      "Waitlisted applicant the system confirms into the freed bed (automatic evaluation mode only)",
  })
  substitute!: WithdrawalSubstituteDto | null
}

export class OrganizerWithdrawalPreviewResponseDto {
  @ApiProperty({ type: [WithdrawalTermImpactDto] }) terms!: WithdrawalTermImpactDto[]
  @ApiProperty() overpaymentCzk!: number

  static fromDomain(impact: WithdrawalImpact): OrganizerWithdrawalPreviewResponseDto {
    return impact
  }
}

export class OrganizerWithdrawalResponseDto {
  @ApiProperty() changedAt!: string
  @ApiProperty({ nullable: true, type: String }) changedByName!: string | null
}
