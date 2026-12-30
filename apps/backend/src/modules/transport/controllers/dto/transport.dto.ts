import {
  AbsentParticipant,
  ApplicationTransport,
  EventTransport,
  MAX_CAPACITY,
  StayChange,
  TermTransportAssignmentPreview,
  TermTransportParticipants,
  TransportInput,
  TransportKind,
  TransportParticipants,
} from "@/modules/transport/domain/transport"
import { toPragueWallTime } from "@/shared/domain/prague-wall-time"
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger"
import { Transform } from "class-transformer"
import {
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  MinLength,
} from "class-validator"

export class StayChangeResponseDto {
  @ApiProperty()
  applicationId!: string

  @ApiProperty()
  name!: string

  @ApiProperty({ enum: ["ARRIVAL", "DEPARTURE"] })
  kind!: StayChange["kind"]

  @ApiProperty({ example: "2027-07-12T18:30", description: "Europe/Prague wall time" })
  at!: string

  static fromDomain(change: StayChange): StayChangeResponseDto {
    return { ...change, at: toPragueWallTime(change.at) }
  }
}

/** The largest value of the database column; there is no product limit. */

const trim = ({ value }: { value: unknown }) => (typeof value === "string" ? value.trim() : value)

export class UpdateTransportRequestDto {
  @ApiPropertyOptional({
    example: "Autobus z Prahy",
    maxLength: 100,
    description: "Required for a ride; ignored for own transport",
  })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(100)
  name?: string

  @ApiPropertyOptional({
    example: "Praha, Černý Most · nástupiště 3",
    maxLength: 200,
    description: "Required for a ride; ignored for own transport",
  })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(200)
  departurePlace?: string

  @ApiPropertyOptional({
    example: "2027-07-12T06:00:00.000Z",
    description:
      "ISO 8601 instant, no later than the last day of the term; required for a ride, ignored for own transport",
  })
  @IsOptional()
  @IsDateString()
  departureAt?: string

  @ApiPropertyOptional({
    example: "Parkoviště za bránou, vjezd z hlavní silnice.",
    maxLength: 2000,
    description: "Free text for the participant: address, where to park, what to bring",
  })
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(2000)
  instructions?: string

  @ApiPropertyOptional({
    example: 45,
    minimum: 1,
    nullable: true,
    type: Number,
    description:
      "Seats of a ride, only informative (choosing is never blocked); ignored for own transport",
  })
  @IsOptional()
  @IsInt()
  @Max(MAX_CAPACITY)
  // Not `@Min(1)`: a value of 0 or less must come back as TRANSPORT_CAPACITY_INVALID with its
  // translated message, which a class-validator error has no code for.
  capacity?: number | null

  toInput(): Partial<TransportInput> {
    return {
      name: this.name,
      departurePlace: this.departurePlace,
      departureAt: this.departureAt ? new Date(this.departureAt) : undefined,
      instructions: this.instructions ?? null,
      capacity: this.capacity ?? null,
    }
  }
}

export class CreateTransportRequestDto extends UpdateTransportRequestDto {
  @ApiProperty({ description: "The term the transport goes to" })
  @IsString()
  @MinLength(1)
  termId!: string

  @ApiProperty({ enum: ["SCHEDULED", "OWN"], description: "Own transport: at most one per term" })
  @IsIn(["SCHEDULED", "OWN"])
  kind!: TransportKind
}

export class ChooseTransportRequestDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  termId!: string

  @ApiProperty({ description: "Id of one of the transport offered in the term" })
  @IsString()
  @MinLength(1)
  transportId!: string
}

export class AssignTermTransportRequestDto {
  @ApiProperty({ type: [String] })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsString({ each: true })
  @MinLength(1, { each: true })
  applicationIds!: string[]

  @ApiProperty({ description: "Transport offered in this term" })
  @IsString()
  @MinLength(1)
  transportId!: string
}

export class TermTransportAssignmentPreviewDto implements TermTransportAssignmentPreview {
  @ApiProperty() replacedCount!: number
  @ApiProperty() exceededBy!: number
}

class TermTransportParticipantDto {
  @ApiProperty() applicationId!: string
  @ApiProperty() name!: string
  @ApiProperty({ type: String, nullable: true }) transportId!: string | null
  @ApiProperty() isEditable!: boolean
}

export class TermTransportParticipantsResponseDto implements TermTransportParticipants {
  @ApiProperty() isEditable!: boolean
  @ApiProperty({ type: [TermTransportParticipantDto] })
  participants!: TermTransportParticipantDto[]
}

export class TransportOptionDto {
  @ApiProperty() id!: string
  @ApiProperty({ enum: ["SCHEDULED", "OWN"] }) kind!: TransportKind
  @ApiProperty({ description: "Empty for own transport" }) name!: string
  @ApiProperty({ nullable: true, type: String }) departurePlace!: string | null
  @ApiProperty({ nullable: true, type: String, format: "date-time" }) departureAt!: string | null
  @ApiProperty({ nullable: true, type: String }) instructions!: string | null
}

export class AbsentParticipantDto {
  @ApiProperty() applicationId!: string
  @ApiProperty() name!: string
  @ApiProperty({ enum: ["LATE_ARRIVAL", "EARLY_DEPARTURE", "OWN_TRANSPORT", "NOT_CHOSEN"] })
  reason!: AbsentParticipant["reason"]
  @ApiProperty({
    nullable: true,
    type: String,
    example: "2027-07-12T18:30",
    description: "Europe/Prague wall time of the late arrival or early departure",
  })
  at!: string | null

  static fromDomain(absent: AbsentParticipant): AbsentParticipantDto {
    const { applicationId, name, reason, at } = absent
    return { applicationId, name, reason, at: at ? toPragueWallTime(at) : null }
  }
}

export class AbsentParticipantWithPhoneDto extends AbsentParticipantDto {
  @ApiProperty({ nullable: true, type: String }) phone!: string | null

  static override fromDomain(absent: AbsentParticipant): AbsentParticipantWithPhoneDto {
    return { ...AbsentParticipantDto.fromDomain(absent), phone: absent.phone }
  }
}

export class TransportSummaryDto extends TransportOptionDto {
  @ApiProperty() participantsCount!: number
  @ApiProperty({ nullable: true, type: Number }) capacity!: number | null
  @ApiProperty({
    description:
      "People over the capacity; 0 while they fit, without a capacity or once the term is over",
  })
  exceededBy!: number
  @ApiProperty({ description: "`exceededBy` if one more person chose this ride" })
  exceededByNextChoice!: number
  @ApiProperty({
    type: [AbsentParticipantDto],
    description:
      "Who will not be on the ride, by its direction; only for a ride with a capacity (no phones)",
  })
  absent!: AbsentParticipantDto[]
}

class TermDto {
  @ApiProperty() termId!: string
  @ApiProperty({ nullable: true, type: String }) termName!: string | null
  @ApiProperty({ example: "2027-07-12" }) startsOn!: string
  @ApiProperty({ example: "2027-07-18" }) endsOn!: string
}

export class TermTransportDto extends TermDto {
  @ApiProperty({ type: [TransportSummaryDto] }) transports!: TransportSummaryDto[]
}

export class EventTransportResponseDto {
  @ApiProperty() eventName!: string
  @ApiProperty({ type: [TermTransportDto] }) terms!: TermTransportDto[]

  static fromDomain(domain: EventTransport): EventTransportResponseDto {
    return {
      ...domain,
      terms: domain.terms.map((term) => ({
        ...term,
        transports: term.transports.map((item) => ({
          ...item,
          departureAt: item.departureAt?.toISOString() ?? null,
          absent: item.absent.map(AbsentParticipantDto.fromDomain),
        })),
      })),
    }
  }
}

export class TransportParticipantDto {
  @ApiProperty() applicationId!: string
  @ApiProperty() name!: string
  @ApiProperty() email!: string
  @ApiProperty({ type: String, nullable: true }) phone!: string | null
}

export class TransportParticipantsResponseDto extends TermDto {
  @ApiProperty({ description: "Empty for own transport" }) name!: string
  @ApiProperty({ enum: ["SCHEDULED", "OWN"] }) kind!: TransportKind
  @ApiProperty({ type: [TransportParticipantDto] }) participants!: TransportParticipantDto[]
  @ApiProperty({ nullable: true, type: Number }) capacity!: number | null
  @ApiProperty({
    description:
      "People who chose the ride, the number `exceededBy` is counted from; 0 without a capacity",
  })
  taken!: number
  @ApiProperty({
    description:
      "People over the capacity; 0 while they fit, without a capacity or once the term is over",
  })
  exceededBy!: number
  @ApiProperty({
    type: [AbsentParticipantWithPhoneDto],
    description: "Who will not be on the ride, with phones; only with `forPrint=true`, else empty",
  })
  absent!: AbsentParticipantWithPhoneDto[]

  static fromDomain(domain: TransportParticipants): TransportParticipantsResponseDto {
    return { ...domain, absent: domain.absent.map(AbsentParticipantWithPhoneDto.fromDomain) }
  }
}

export class TermChoiceDto extends TermDto {
  @ApiProperty() status!: string
  @ApiProperty({ nullable: true, type: String }) selectedTransportId!: string | null
  @ApiProperty({
    description: "The term is not over, so the transport can still be chosen (D-192)",
  })
  isEditable!: boolean
  @ApiProperty({ type: [TransportOptionDto] }) options!: TransportOptionDto[]
}

export class ApplicationTransportResponseDto {
  @ApiProperty() participantName!: string
  @ApiProperty() eventName!: string
  @ApiProperty({ type: [TermChoiceDto] }) terms!: TermChoiceDto[]

  static fromDomain(domain: ApplicationTransport): ApplicationTransportResponseDto {
    return {
      ...domain,
      terms: domain.terms.map((term) => ({
        ...term,
        options: term.options.map((item) => ({
          ...item,
          departureAt: item.departureAt?.toISOString() ?? null,
        })),
      })),
    }
  }
}
