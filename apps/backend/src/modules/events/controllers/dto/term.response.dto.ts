import { EventTerm } from "@/modules/events/domain/event-term"
import { ApiProperty } from "@nestjs/swagger"

export class TermResponseDto {
  @ApiProperty()
  id!: string

  @ApiProperty()
  eventId!: string

  @ApiProperty({ example: "Letní turnus 1", nullable: true, type: String })
  name!: string | null

  @ApiProperty({ example: "2027-07-12" })
  startsOn!: string

  @ApiProperty({ example: "2027-07-18" })
  endsOn!: string

  @ApiProperty({ type: String, format: "date", nullable: true })
  paymentDueOn!: string | null

  @ApiProperty()
  priceCzk!: number

  @ApiProperty({ enum: ["GENDERED", "SHARED"] })
  roomMode!: "GENDERED" | "SHARED"

  @ApiProperty()
  roomCount!: number

  @ApiProperty({ description: "All beds of the term's own rooms." })
  capacity!: number

  @ApiProperty()
  confirmedCount!: number

  @ApiProperty({ description: "Beds taken by the organizing team." })
  teamCount!: number

  @ApiProperty()
  waitlistedCount!: number

  @ApiProperty({ description: "Applications waiting for the organizer's decision." })
  toEvaluateCount!: number

  @ApiProperty({ type: String, nullable: true, description: "Set once the term is cancelled." })
  cancelledAt!: string | null

  @ApiProperty({ type: String, nullable: true })
  cancelReason!: string | null

  static fromDomain(term: EventTerm): TermResponseDto {
    return {
      id: term.id,
      eventId: term.eventId,
      name: term.name,
      startsOn: term.startsOn,
      endsOn: term.endsOn,
      paymentDueOn: term.paymentDueOn,
      priceCzk: term.priceCzk,
      roomMode: term.roomMode,
      roomCount: term.roomCount,
      capacity: term.capacity,
      confirmedCount: term.confirmedCount,
      teamCount: term.teamCount,
      waitlistedCount: term.waitlistedCount,
      toEvaluateCount: term.toEvaluateCount,
      cancelledAt: term.cancelledAt?.toISOString() ?? null,
      cancelReason: term.cancelReason,
    }
  }
}

export class CancelTermResponseDto extends TermResponseDto {
  @ApiProperty({
    description:
      "Applications cancelled with the term: every status except archived (and already cancelled).",
  })
  cancelledApplications!: number

  static fromCancellation(term: EventTerm, cancelledApplications: number): CancelTermResponseDto {
    return { ...TermResponseDto.fromDomain(term), cancelledApplications }
  }
}
