import {
  HealthAccessPage,
  HealthAccessRow,
} from "@/modules/health-access/repositories/health-access.repository"
import { ApiProperty } from "@nestjs/swagger"

export class HealthAccessEntryDto {
  @ApiProperty() id!: string
  @ApiProperty({ enum: ["VIEWED", "PRINTED", "EXPORTED", "ENTERED", "CHANGED"] })
  kind!: HealthAccessRow["kind"]
  @ApiProperty({ enum: ["HEALTH", "MEALS", "KITCHEN_SUMMARY", "DOCUMENT"] })
  subject!: HealthAccessRow["subject"]
  @ApiProperty({
    nullable: true,
    description: "The term of a kitchen summary; null for the others or once the term is gone.",
    type: Object,
  })
  term!: { name: string | null; startsOn: string; endsOn: string } | null
  @ApiProperty({ format: "date-time" }) at!: string
  @ApiProperty({ description: "Name of the organizer who did it." }) author!: string

  static fromDomain(row: HealthAccessRow): HealthAccessEntryDto {
    return {
      id: row.id,
      kind: row.kind,
      subject: row.subject,
      term: row.term && {
        name: row.term.name,
        startsOn: row.term.startsOn.toISOString().slice(0, 10),
        endsOn: row.term.endsOn.toISOString().slice(0, 10),
      },
      at: row.createdAt.toISOString(),
      author: row.actorName,
    }
  }
}

export class HealthAccessPageDto {
  @ApiProperty({ description: "All records of the application or the team member." }) total!: number
  @ApiProperty({ type: [HealthAccessEntryDto] }) items!: HealthAccessEntryDto[]

  static fromDomain(page: HealthAccessPage): HealthAccessPageDto {
    return {
      total: page.total,
      items: page.items.map((row) => HealthAccessEntryDto.fromDomain(row)),
    }
  }
}
