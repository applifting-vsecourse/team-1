import {
  EDITABLE_FIELDS,
  HistoryEntry,
  HistoryFieldChange,
  LOGISTICS_FIELDS,
  LogisticsField,
} from "@/modules/applications/domain/application-history"
import { ApiProperty } from "@nestjs/swagger"

export class HistoryFieldChangeDto {
  @ApiProperty({ enum: EDITABLE_FIELDS }) field!: HistoryFieldChange["field"]
  @ApiProperty({
    required: false,
    nullable: true,
    type: String,
    description: "Null: the field was empty. Not sent for the accommodation note.",
  })
  from?: string | null
  @ApiProperty({
    required: false,
    nullable: true,
    type: String,
    description: "Null: the field is empty now. Not sent for the accommodation note.",
  })
  to?: string | null
}

const STATUSES = ["TO_EVALUATE", "CONFIRMED", "WAITLISTED", "CANCELLED", "ARCHIVED"]

/** One change of an application: when, by whom and what. The fields after `author` depend on `kind`. */
export class HistoryEntryDto {
  @ApiProperty() id!: string
  @ApiProperty({
    enum: [
      "APPLICATION_CREATED",
      "STATUS_CHANGE",
      "PAYMENT",
      "PAYMENT_CANCELLED",
      "EDIT",
      "LOGISTICS",
      "CANCELLATION_FEE",
    ],
  })
  kind!: HistoryEntry["kind"]
  @ApiProperty() at!: string
  @ApiProperty({
    nullable: true,
    type: String,
    description: "Null for system changes and legacy cancellations without an author",
  })
  author!: string | null

  @ApiProperty({ required: false, description: "APPLICATION_CREATED: added by an organizer" })
  createdByOrganizer?: boolean

  @ApiProperty({
    nullable: true,
    type: String,
    description: "STATUS_CHANGE, LOGISTICS: optional term name",
  })
  termName?: string | null
  @ApiProperty({ required: false, description: "STATUS_CHANGE: first day of the term" })
  startsOn?: string
  @ApiProperty({ required: false, description: "STATUS_CHANGE: last day of the term" })
  endsOn?: string
  @ApiProperty({ required: false, enum: STATUSES }) fromStatus?: string
  @ApiProperty({ required: false, enum: STATUSES }) toStatus?: string

  @ApiProperty({
    required: false,
    description:
      "PAYMENT, PAYMENT_CANCELLED: original receipt total in whole CZK; negative for a refund",
  })
  amountCzk?: number
  @ApiProperty({
    required: false,
    enum: ["WRITTEN", "EDITED", "DELETED", "REFUNDED"],
    description: "CANCELLATION_FEE: what happened to the amount kept of the cancelled term",
  })
  change?: string
  @ApiProperty({ required: false, description: "CANCELLATION_FEE: the kept amount after the step" })
  balanceCzk?: number
  @ApiProperty({ required: false, description: "PAYMENT: replaces an earlier receipt" })
  isCorrection?: boolean
  @ApiProperty({ required: false, description: "PAYMENT: the receipt was cancelled since" })
  isCancelled?: boolean

  @ApiProperty({
    required: false,
    type: [HistoryFieldChangeDto],
    description: "EDIT: the changed details; a flag is the text true or false",
  })
  changes?: HistoryFieldChangeDto[]

  @ApiProperty({
    required: false,
    enum: LOGISTICS_FIELDS,
    description: "LOGISTICS: what the organizer wrote for the participant",
  })
  field?: LogisticsField
  @ApiProperty({ required: false, nullable: true, type: String, description: "LOGISTICS: before" })
  from?: string | null
  @ApiProperty({ required: false, nullable: true, type: String, description: "LOGISTICS: after" })
  to?: string | null

  static fromDomain(entry: HistoryEntry): HistoryEntryDto {
    const base = {
      id: entry.id,
      kind: entry.kind,
      at: entry.at.toISOString(),
      author: entry.author,
    }
    if (entry.kind === "APPLICATION_CREATED" && entry.createdByOrganizer) {
      return { ...base, createdByOrganizer: true }
    }
    if (entry.kind === "STATUS_CHANGE") {
      return {
        ...base,
        termName: entry.termName,
        startsOn: entry.startsOn.toISOString().slice(0, 10),
        endsOn: entry.endsOn.toISOString().slice(0, 10),
        fromStatus: entry.fromStatus,
        toStatus: entry.toStatus,
      }
    }
    if (entry.kind === "LOGISTICS") {
      return {
        ...base,
        field: entry.field,
        termName: entry.term?.name ?? null,
        startsOn: entry.term?.startsOn.toISOString().slice(0, 10),
        endsOn: entry.term?.endsOn.toISOString().slice(0, 10),
        from: entry.from,
        to: entry.to,
      }
    }
    if (entry.kind === "EDIT") return { ...base, changes: entry.changes }
    if (entry.kind === "PAYMENT_CANCELLED") return { ...base, amountCzk: entry.amountCzk }
    if (entry.kind === "PAYMENT") {
      return {
        ...base,
        amountCzk: entry.amountCzk,
        isCorrection: entry.isCorrection,
        isCancelled: entry.isCancelled,
      }
    }
    if (entry.kind === "CANCELLATION_FEE") {
      return {
        ...base,
        change: entry.change,
        amountCzk: entry.amountCzk,
        balanceCzk: entry.balanceCzk,
        termName: entry.termName,
        startsOn: entry.startsOn.toISOString().slice(0, 10),
        endsOn: entry.endsOn.toISOString().slice(0, 10),
      }
    }
    return base
  }
}

export class HistoryPageDto {
  @ApiProperty({ description: "All entries, not only those of this page" }) total!: number
  @ApiProperty({ type: [HistoryEntryDto], description: "Newest first" }) items!: HistoryEntryDto[]
}
