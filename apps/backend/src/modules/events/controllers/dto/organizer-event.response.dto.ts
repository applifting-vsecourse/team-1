import { EvaluationMode } from "@/modules/applications/domain/evaluation-mode"
import { MissingForApplications } from "@/modules/applications/domain/public-event"
import { EventModulesDto } from "@/modules/events/controllers/dto/event-modules.dto"
import { MODULE_SECTIONS, ModuleSection } from "@/modules/events/domain/module-sections"
import { EventTermSummary, OrganizerEvent } from "@/modules/events/domain/organizer-event"
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger"

export class EventTermSummaryDto {
  @ApiProperty()
  id!: string

  @ApiProperty({ example: "Letní turnus 1", nullable: true, type: String })
  name!: string | null

  @ApiProperty({ example: "2027-07-12" })
  startsOn!: string

  @ApiProperty({ example: "2027-07-18" })
  endsOn!: string

  @ApiProperty({ enum: ["GENDERED", "SHARED"] })
  roomMode!: "GENDERED" | "SHARED"

  @ApiProperty()
  roomCount!: number

  @ApiProperty({ description: "All beds of the term's own rooms." })
  capacity!: number

  @ApiProperty({ type: String, format: "date", nullable: true })
  paymentDueOn!: string | null

  @ApiProperty()
  confirmedCount!: number

  static fromDomain(term: EventTermSummary): EventTermSummaryDto {
    return { ...term }
  }
}

export class OrganizerEventResponseDto {
  @ApiProperty()
  id!: string

  @ApiProperty()
  organizationId!: string

  @ApiProperty({ example: "Letní kemp z. s." })
  organizationName!: string

  @ApiProperty({ type: String, nullable: true })
  organizationContactEmail!: string | null

  @ApiProperty({ example: "Letní kemp 2027" })
  name!: string

  @ApiProperty({ type: String, nullable: true })
  description!: string | null

  @ApiProperty({ type: String, nullable: true })
  location!: string | null

  @ApiProperty({ type: String, nullable: true })
  contactEmail!: string | null

  @ApiProperty({ type: String, nullable: true })
  contactPhone!: string | null

  @ApiProperty({ description: "Listed in the public catalog; off by default (US-122)." })
  publishedInCatalog!: boolean

  @ApiProperty({
    type: String,
    nullable: true,
    description: "File name of the page photo; `null` without one.",
  })
  photoFileName!: string | null

  @ApiProperty({ description: "Token of the application link `/apply/<publicToken>`." })
  publicToken!: string

  @ApiProperty()
  createdAt!: string

  @ApiProperty({
    description:
      "The oldest remaining event is free and includes every module for organizations created from the launch of the offer (D-365).",
  })
  isFree!: boolean

  @ApiProperty()
  termCount!: number

  @ApiProperty({
    type: String,
    nullable: true,
    example: "2027-07-04",
    description: "Start of the first term, ISO date.",
  })
  startsOn!: string | null

  @ApiProperty({
    type: String,
    nullable: true,
    example: "2027-08-14",
    description: "End of the last term, ISO date.",
  })
  endsOn!: string | null

  @ApiProperty({ enum: ["AUTOMATIC", "MANUAL"], description: "How applications are evaluated." })
  evaluationMode!: EvaluationMode

  @ApiProperty({
    description:
      "The organizer has not chosen or confirmed the evaluation mode yet; `evaluationMode` is then only the stored default and the application link stays closed (US-560).",
  })
  evaluationModePending!: boolean

  @ApiProperty({ type: String, nullable: true, example: "2027-07-01" })
  cancellationStartsOn!: string | null

  @ApiProperty({ type: String, nullable: true, description: "Cancellation terms (US-47)." })
  cancellationTerms!: string | null

  @ApiProperty({ example: 10, description: "Days from confirmation to pay (D-099)." })
  paymentPeriodDays!: number

  @ApiProperty()
  isPaymentDateFixed!: boolean

  @ApiProperty({ description: "The payment reminder goes out by itself after the deadline." })
  automaticPaymentReminder!: boolean

  @ApiProperty({
    description:
      "The event has at least one received application (cancelled ones too), so the evaluation mode can no longer change (D-083).",
  })
  evaluationModeLocked!: boolean

  @ApiProperty({ type: EventModulesDto, description: "Paid modules switched on (D-320)." })
  modules!: EventModulesDto

  @ApiPropertyOptional({
    enum: MODULE_SECTIONS,
    isArray: true,
    description: "Unread menu markers on the current organizer's event detail.",
  })
  newSections?: ModuleSection[]

  @ApiPropertyOptional({
    enum: MODULE_SECTIONS,
    isArray: true,
    description: "Enabled sections not yet opened, including those enabled at creation.",
  })
  unvisitedSections?: ModuleSection[]

  @ApiProperty({
    description:
      "A switched-on module is locked if the event has an application (D-320) or is the free event of an organization created from the launch of the offer (D-365).",
  })
  modulesLocked!: boolean

  @ApiProperty({
    enum: ["UNBILLED", "BILLED", "PAID"],
    description: "Settlement of the platform fee. Once billed, the modules cannot change (D-374).",
  })
  billingStatus!: "UNBILLED" | "BILLED" | "PAID"

  @ApiProperty({
    description:
      "At least one application exists, so the event cannot be deleted (the server still checks on delete).",
  })
  hasApplications!: boolean

  @ApiProperty({
    description: "Registration has launched and the event meets the form requirements.",
  })
  applicationsOpen!: boolean

  @ApiProperty()
  registrationPaused!: boolean

  @ApiProperty({ type: String, nullable: true, description: "Pause instant, in UTC." })
  registrationPausedAt!: string | null

  @ApiProperty({ type: String, nullable: true, description: "Organizer who paused registration." })
  registrationPausedByName!: string | null

  @ApiProperty({ type: String, nullable: true, description: "Internal organizer note." })
  registrationPauseNote!: string | null

  @ApiProperty({ type: String, nullable: true, description: "Scheduled launch instant, in UTC." })
  scheduledRegistrationAt!: string | null

  @ApiProperty({ type: String, nullable: true, description: "Actual launch instant, in UTC." })
  registrationLaunchedAt!: string | null

  @ApiProperty()
  registrationScheduleChanged!: boolean

  @ApiProperty({ description: "Whether the launch instant was recorded by the data migration." })
  registrationLaunchBackfilled!: boolean

  @ApiProperty({
    description:
      "The scheduled launch time has passed and registration is waiting for requirements.",
  })
  registrationOverdue!: boolean

  @ApiProperty({
    description: "The event meets or has previously met the initial setup requirements.",
  })
  setupCompleted!: boolean

  @ApiProperty({
    description:
      "Every offered term has already started: registration is closed and the event is not in the catalog (D-271).",
  })
  allTermsStarted!: boolean

  @ApiProperty({
    enum: ["TERM", "ROOM", "EVALUATION_MODE"],
    isArray: true,
    description: "What is still missing before the application link works.",
  })
  missing!: MissingForApplications[]

  @ApiProperty({
    type: [EventTermSummaryDto],
    description: "Terms that are still offered, in chronological order.",
  })
  terms!: EventTermSummaryDto[]

  static fromDomain(event: OrganizerEvent): OrganizerEventResponseDto {
    return {
      id: event.id,
      organizationId: event.organizationId,
      organizationName: event.organizationName,
      organizationContactEmail: event.organizationContactEmail,
      name: event.name,
      description: event.description,
      location: event.location,
      contactEmail: event.contactEmail,
      contactPhone: event.contactPhone,
      publishedInCatalog: event.publishedInCatalog,
      photoFileName: event.photoFileName,
      publicToken: event.publicToken,
      createdAt: event.createdAt.toISOString(),
      isFree: event.isFree,
      termCount: event.termCount,
      startsOn: event.startsOn,
      endsOn: event.endsOn,
      applicationsOpen: event.applicationsOpen,
      scheduledRegistrationAt: event.scheduledRegistrationAt?.toISOString() ?? null,
      registrationLaunchedAt: event.registrationLaunchedAt?.toISOString() ?? null,
      registrationLaunchBackfilled: event.registrationLaunchBackfilled ?? false,
      registrationPaused: event.registrationPaused,
      registrationScheduleChanged: event.registrationScheduleChanged,
      registrationPausedAt: event.registrationPausedAt?.toISOString() ?? null,
      registrationPausedByName: event.registrationPausedByName,
      registrationPauseNote: event.registrationPauseNote,
      registrationOverdue: event.registrationOverdue,
      setupCompleted: event.setupCompleted || event.missing.length === 0,
      allTermsStarted: event.allTermsStarted,
      missing: event.missing,
      evaluationMode: event.evaluationMode,
      evaluationModePending: event.evaluationModePending,
      cancellationStartsOn: event.cancellationStartsOn,
      cancellationTerms: event.cancellationTerms,
      paymentPeriodDays: event.paymentPeriodDays,
      isPaymentDateFixed: event.isPaymentDateFixed,
      automaticPaymentReminder: event.automaticPaymentReminder,
      evaluationModeLocked: event.evaluationModeLocked,
      modules: { ...event.modules },
      modulesLocked: event.modulesLocked,
      billingStatus: event.billingStatus,
      newSections: event.newSections,
      unvisitedSections: event.unvisitedSections,
      hasApplications: event.applicationCount > 0,
      terms: event.terms.map((term) => EventTermSummaryDto.fromDomain(term)),
    }
  }
}
