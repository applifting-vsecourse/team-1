import { SubstituteRecordDto } from "@/modules/applications/controllers/dto/substitute-record.dto"
import { manualStatusTargets } from "@/modules/applications/domain/status-transition"
import { TermStatusDetail } from "@/modules/applications/domain/term-status"
import { MAX_TERM_NUMBER } from "@/modules/applications/domain/variable-symbol"
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger"
import { Type } from "class-transformer"
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  ValidateNested,
} from "class-validator"

const STATUSES = ["TO_EVALUATE", "CONFIRMED", "WAITLISTED", "CANCELLED", "ARCHIVED"] as const
/** What an organizer can set: nothing leads back to "to evaluate" (US-102). */
const TARGET_STATUSES = ["CONFIRMED", "WAITLISTED", "CANCELLED"] as const

export class ChangeTermStatusRequestDto {
  @ApiProperty({ enum: TARGET_STATUSES })
  @IsIn(TARGET_STATUSES)
  status!: (typeof TARGET_STATUSES)[number]

  @ApiPropertyOptional({
    description: "Confirm knowingly even though no bed of the applicant's gender is free.",
  })
  @IsOptional()
  @IsBoolean()
  confirmOverCapacity?: boolean
}

class ApplicationDecisionTermDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  termId!: string

  @ApiProperty({ enum: ["TO_EVALUATE", "WAITLISTED"] })
  @IsIn(["TO_EVALUATE", "WAITLISTED"])
  expectedFrom!: "TO_EVALUATE" | "WAITLISTED"

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  confirmOverCapacity?: boolean
}

export class ApplyApplicationDecisionDto {
  @ApiProperty({ enum: TARGET_STATUSES })
  @IsIn(TARGET_STATUSES)
  status!: (typeof TARGET_STATUSES)[number]

  @ApiProperty({ type: [ApplicationDecisionTermDto], maxItems: MAX_TERM_NUMBER })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_TERM_NUMBER)
  @ArrayUnique((term: ApplicationDecisionTermDto | null) => term?.termId)
  @ValidateNested({ each: true })
  @Type(() => ApplicationDecisionTermDto)
  terms!: ApplicationDecisionTermDto[]
}

class StatusChangeEntryDto {
  @ApiProperty() id!: string
  @ApiProperty({ enum: ["STATUS_CHANGED", "CREATED_BY_ORGANIZER"] }) kind!: string
  @ApiProperty({ enum: STATUSES }) fromStatus!: string
  @ApiProperty({ enum: STATUSES }) toStatus!: string
  @ApiProperty({ nullable: true, type: String, description: "Null: changed by the system" })
  changedByName!: string | null
  @ApiProperty() changedAt!: string
}

export class TermStatusResponseDto {
  @ApiProperty() termId!: string
  @ApiProperty({ nullable: true, type: String }) roomName!: string | null
  @ApiProperty({ nullable: true, type: String }) name!: string | null
  @ApiProperty() startsOn!: string
  @ApiProperty() endsOn!: string
  @ApiProperty({ enum: STATUSES }) status!: string
  @ApiProperty() priceCzk!: number
  @ApiProperty() owedCzk!: number
  @ApiProperty() debtCzk!: number
  @ApiProperty() confirmationExceedsCapacity!: boolean
  @ApiProperty() confirmationNextOccupied!: number
  @ApiProperty() capacity!: number
  @ApiProperty() occupied!: number
  @ApiProperty() confirmationCapacity!: number
  @ApiProperty() confirmationOccupied!: number
  @ApiProperty() confirmationDueCzk!: number
  @ApiProperty({
    nullable: true,
    type: Number,
    description: "Current place in the term and bed group waitlist",
  })
  waitlistPosition!: number | null
  @ApiProperty({ enum: STATUSES, isArray: true, description: "Statuses an organizer may set now" })
  allowedStatuses!: string[]
  @ApiProperty({ type: [StatusChangeEntryDto] }) history!: StatusChangeEntryDto[]
  @ApiProperty({
    type: [SubstituteRecordDto],
    description:
      "Confirmations from the waitlist in this term that confirmed or skipped it (US-105)",
  })
  substituteRecords!: SubstituteRecordDto[]

  static fromDomain(term: TermStatusDetail): TermStatusResponseDto {
    return {
      termId: term.termId,
      roomName: term.roomName,
      name: term.name,
      startsOn: term.startsOn.toISOString().slice(0, 10),
      endsOn: term.endsOn.toISOString().slice(0, 10),
      status: term.status,
      priceCzk: term.priceCzk,
      owedCzk: term.owedCzk,
      debtCzk: term.debtCzk,
      confirmationExceedsCapacity: term.confirmationExceedsCapacity,
      confirmationNextOccupied: term.confirmationNextOccupied,
      capacity: term.capacity,
      occupied: term.occupied,
      confirmationCapacity: term.confirmationCapacity,
      confirmationOccupied: term.confirmationOccupied,
      confirmationDueCzk: term.confirmationDueCzk,
      waitlistPosition: term.waitlistPosition,
      allowedStatuses: manualStatusTargets(term.status, term.owedCzk),
      history: term.history.map((entry) => ({
        ...entry,
        changedAt: entry.changedAt.toISOString(),
      })),
      substituteRecords: term.substituteRecords.map((record) =>
        SubstituteRecordDto.fromDomain(record),
      ),
    }
  }
}
