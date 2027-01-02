import { PrismaService } from "@/core/prisma/prisma.service"
import { prismaTransaction, Transaction } from "@/core/prisma/unit-of-work"
import { Prisma } from "@/generated/prisma/client"
import { computeTotalBeds } from "@/modules/applications/domain/capacity"
import {
  EvaluationMode,
  isEvaluationModeLocked,
} from "@/modules/applications/domain/evaluation-mode"
import { ROOM_CAPACITY_SELECT } from "@/modules/applications/repositories/room-capacity.select"
import { defaultCostCategories } from "@/modules/economics/domain/cost-category"
import { EventModules } from "@/modules/events/domain/event-modules"
import { sortTerms } from "@/modules/events/domain/event-term"
import { NewEvent, StoredEvent } from "@/modules/events/domain/organizer-event"
import { PaymentPeriodChange, TermPaymentDate } from "@/modules/events/domain/payment-period"
import { PhotoContentType, PublicPageInput } from "@/modules/events/domain/public-page"
import { RegistrationPause } from "@/modules/events/domain/registration-pause"
import { DEFAULT_MEAL_OPTION_NAMES } from "@/modules/meals/domain/meals"
import { AppException } from "@/shared/errors/app.exception"
import { HttpStatus, Injectable } from "@nestjs/common"

/** What the domain needs to tell which event of the organization is the free one. */
const organizationEvents = {
  createdAt: true,
  events: { select: { id: true, createdAt: true, feeBaseCzk: true } },
} as const

const include = {
  organization: { select: { name: true, contactEmail: true, ...organizationEvents } },
  terms: {
    where: { cancelledAt: null },
    select: {
      id: true,
      name: true,
      startsOn: true,
      endsOn: true,
      paymentDueOn: true,
      roomMode: true,
      rooms: { select: ROOM_CAPACITY_SELECT },
      _count: { select: { applicationTerms: { where: { status: "CONFIRMED" } } } },
    },
  },
  photo: { select: { fileName: true } },
  _count: { select: { applications: true } },
} as const

type MigrationWindow = { startedAt: Date; finishedAt: Date }

type EventRow = Prisma.EventGetPayload<{ include: typeof include }>

const isoDate = (date: Date): string => date.toISOString().slice(0, 10)

function toStored(row: EventRow, backfill: MigrationWindow | undefined = undefined): StoredEvent {
  const launchedAt = row.registrationLaunchedAt
  const registrationLaunchBackfilled = Boolean(
    launchedAt && backfill && launchedAt >= backfill.startedAt && launchedAt <= backfill.finishedAt,
  )
  const starts = row.terms.map((term) => isoDate(term.startsOn)).sort()
  const ends = row.terms.map((term) => isoDate(term.endsOn)).sort()
  const terms = row.terms.map((term) => ({
    id: term.id,
    name: term.name,
    startsOn: isoDate(term.startsOn),
    endsOn: isoDate(term.endsOn),
    paymentDueOn: term.paymentDueOn && isoDate(term.paymentDueOn),
    roomMode: term.roomMode,
    roomCount: term.rooms.length,
    capacity: computeTotalBeds(term.rooms),
    confirmedCount: term._count.applicationTerms,
  }))
  return {
    id: row.id,
    organizationId: row.organizationId,
    organizationName: row.organization.name,
    organizationContactEmail: row.organization.contactEmail,
    name: row.name,
    description: row.description,
    location: row.location,
    contactEmail: row.contactEmail,
    contactPhone: row.contactPhone,
    publishedInCatalog: row.publishedInCatalog,
    photoFileName: row.photo?.fileName ?? null,
    publicToken: row.publicToken,
    createdAt: row.createdAt,
    organizationEvents: { createdAt: row.organization.createdAt, events: row.organization.events },
    termCount: row.terms.length,
    termsWithoutRooms: row.terms.filter((term) => term.rooms.length === 0).length,
    applicationCount: row._count.applications,
    billingStatus: row.billingStatus,
    evaluationMode: row.evaluationMode,
    evaluationModePending: row.evaluationModePending,
    setupCompleted: row.setupCompleted,
    registrationScheduleChanged: row.registrationScheduleChanged,
    scheduledRegistrationAt: row.scheduledRegistrationAt,
    registrationLaunchedAt: launchedAt,
    registrationLaunchBackfilled,
    registrationPausedAt: row.registrationPausedAt,
    registrationPausedByName: row.registrationPausedByName,
    registrationPauseNote: row.registrationPauseNote,
    modules: {
      payments: row.paymentsEnabled,
      documentsLogistics: row.documentsLogisticsEnabled,
      economics: row.economicsEnabled,
    },
    cancellationStartsOn: row.cancellationStartsOn ? isoDate(row.cancellationStartsOn) : null,
    cancellationTerms: row.cancellationTerms,
    paymentPeriodDays: row.paymentPeriodDays,
    isPaymentDateFixed: row.isPaymentDateFixed,
    automaticPaymentReminder: row.automaticPaymentReminder,
    startsOn: starts[0] ?? null,
    endsOn: ends[ends.length - 1] ?? null,
    terms: sortTerms(terms),
  }
}

@Injectable()
export class EventsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async hasBankAccount(organizationId: string): Promise<boolean> {
    const organization = await this.prisma.organization.findUnique({
      where: { id: organizationId },
      select: { bankAccount: true },
    })
    return Boolean(organization?.bankAccount)
  }

  async findById(id: string): Promise<StoredEvent | null> {
    const row = await this.prisma.event.findUnique({ where: { id }, include })
    const backfill = row?.registrationLaunchedAt
      ? await this.registrationBackfillWindow()
      : undefined
    return row ? toStored(row, backfill) : null
  }

  async findRegistrationPauseState(
    tx: Transaction,
    id: string,
    organizationId: string,
  ): Promise<{ registrationLaunchedAt: Date | null; registrationPausedAt: Date | null } | null> {
    return prismaTransaction(tx).event.findUnique({
      where: { id, organizationId },
      select: { registrationLaunchedAt: true, registrationPausedAt: true },
    })
  }

  async setRegistrationPause(
    tx: Transaction,
    id: string,
    organizationId: string,
    pause: RegistrationPause,
  ): Promise<void> {
    await prismaTransaction(tx).event.update({
      where: { id, organizationId },
      data: pause,
    })
  }

  async findByOrganizations(organizationIds: string[]): Promise<StoredEvent[]> {
    const rows = await this.prisma.event.findMany({
      where: { organizationId: { in: organizationIds } },
      include,
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    })
    const backfill = rows.some((row) => row.registrationLaunchedAt)
      ? await this.registrationBackfillWindow()
      : undefined
    return rows.map((row) => toStored(row, backfill))
  }

  // Legacy launches have no provenance column. A real launch during the migration can
  // therefore look backfilled. The completed migration is immutable for this process.
  private backfillWindow?: Promise<MigrationWindow | undefined>

  private registrationBackfillWindow(): Promise<MigrationWindow | undefined> {
    this.backfillWindow ??= this.readBackfillWindow().catch((error: unknown) => {
      this.backfillWindow = undefined
      throw error
    })
    return this.backfillWindow
  }

  private async readBackfillWindow(): Promise<MigrationWindow | undefined> {
    // The backfill wrote CURRENT_TIMESTAMP while applying this migration. Round its bounds
    // to the precision of the event column on the same clock that supplied that timestamp.
    const windows = await this.prisma.$queryRaw<MigrationWindow[]>`
      SELECT "started_at"::timestamptz(3) AS "startedAt",
             "finished_at"::timestamptz(3) AS "finishedAt"
      FROM "_prisma_migrations"
      WHERE "migration_name" = '20261220091000_registration_launch'
        AND "finished_at" IS NOT NULL AND "rolled_back_at" IS NULL
    `
    return windows[0]
  }

  async create(tx: Transaction, event: NewEvent): Promise<StoredEvent> {
    const row = await prismaTransaction(tx).event.create({
      data: {
        organizationId: event.organizationId,
        name: event.name,
        description: event.description,
        location: event.location,
        publicToken: event.publicToken,
        paymentsEnabled: event.modules.payments,
        documentsLogisticsEnabled: event.modules.documentsLogistics,
        economicsEnabled: event.modules.economics,
        // The organizer chooses the evaluation mode before the link opens (US-560).
        evaluationModePending: true,
        // A new event offers the usual meal restrictions; the organizer can change the list (US-64).
        mealOptions: {
          create: DEFAULT_MEAL_OPTION_NAMES.map((name, position) => ({
            organizationId: event.organizationId,
            name,
            position,
          })),
        },
        costCategories: { create: defaultCostCategories(event.organizationId) },
      },
      include,
    })
    return toStored(row)
  }

  /** What decides a module change of the event, read inside the event lock of `tx`. */
  async findModulesState(
    tx: Transaction,
    eventId: string,
  ): Promise<{
    modules: EventModules
    applicationCount: number
    billingStatus: StoredEvent["billingStatus"]
    organizationEvents: StoredEvent["organizationEvents"]
  } | null> {
    const row = await prismaTransaction(tx).event.findUnique({
      where: { id: eventId },
      select: {
        paymentsEnabled: true,
        documentsLogisticsEnabled: true,
        economicsEnabled: true,
        billingStatus: true,
        organization: { select: organizationEvents },
        _count: { select: { applications: true } },
      },
    })
    if (!row) return null
    return {
      modules: {
        payments: row.paymentsEnabled,
        documentsLogistics: row.documentsLogisticsEnabled,
        economics: row.economicsEnabled,
      },
      applicationCount: row._count.applications,
      billingStatus: row.billingStatus,
      organizationEvents: {
        createdAt: row.organization.createdAt,
        events: row.organization.events,
      },
    }
  }

  async saveModules(tx: Transaction, eventId: string, modules: EventModules): Promise<void> {
    await prismaTransaction(tx).event.update({
      where: { id: eventId },
      data: {
        paymentsEnabled: modules.payments,
        documentsLogisticsEnabled: modules.documentsLogistics,
        economicsEnabled: modules.economics,
      },
    })
  }

  async findPublicPage(tx: Transaction, id: string, organizationId: string) {
    return prismaTransaction(tx).event.findUnique({
      where: { id, organizationId },
      select: {
        description: true,
        location: true,
        contactEmail: true,
        publishedInCatalog: true,
      },
    })
  }

  async updatePublicPage(
    tx: Transaction,
    id: string,
    organizationId: string,
    page: Partial<PublicPageInput>,
  ): Promise<void> {
    const { count } = await prismaTransaction(tx).event.updateMany({
      where: { id, organizationId },
      data: page,
    })
    if (count !== 1) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
  }

  async setCancellationStart(
    id: string,
    organizationId: string,
    cancellationStartsOn: string | null,
  ): Promise<void> {
    const { count } = await this.prisma.event.updateMany({
      where: { id, organizationId },
      data: {
        cancellationStartsOn: cancellationStartsOn
          ? new Date(`${cancellationStartsOn}T00:00:00.000Z`)
          : null,
      },
    })
    if (count !== 1) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
  }

  async findPaymentPeriod(
    tx: Transaction,
    id: string,
    organizationId: string,
  ): Promise<{ days: number; isPaymentDateFixed: boolean; terms: TermPaymentDate[] } | null> {
    const event = await prismaTransaction(tx).event.findFirst({
      where: { id, organizationId },
      select: {
        paymentPeriodDays: true,
        isPaymentDateFixed: true,
        terms: {
          where: { organizationId },
          select: { id: true, startsOn: true, endsOn: true, paymentDueOn: true, cancelledAt: true },
        },
      },
    })
    return (
      event && {
        days: event.paymentPeriodDays,
        isPaymentDateFixed: event.isPaymentDateFixed,
        terms: event.terms.map((term) => ({
          termId: term.id,
          startsOn: isoDate(term.startsOn),
          endsOn: isoDate(term.endsOn),
          paymentDueOn: term.paymentDueOn && isoDate(term.paymentDueOn),
          cancelled: term.cancelledAt !== null,
        })),
      }
    )
  }

  async savePaymentPeriod(
    tx: Transaction,
    id: string,
    organizationId: string,
    change: PaymentPeriodChange,
    changedAt: Date,
  ): Promise<void> {
    await prismaTransaction(tx).event.update({
      where: { id, organizationId },
      data: {
        isPaymentDateFixed: change.isPaymentDateFixed,
        paymentPeriodDays: change.days?.days,
        paymentPeriodChanges: change.days
          ? { create: { previousDays: change.days.previousDays, changedAt } }
          : undefined,
        terms: {
          update: change.dates.map(({ termId, paymentDueOn, previousDueOn }) => ({
            where: { id: termId, organizationId },
            data: {
              paymentDueOn: paymentDueOn && new Date(paymentDueOn),
              paymentDateChanges: {
                create: { previousDueOn: previousDueOn && new Date(previousDueOn), changedAt },
              },
            },
          })),
        },
      },
    })
  }

  async setCancellationTerms(
    id: string,
    organizationId: string,
    cancellationTerms: string,
  ): Promise<void> {
    const { count } = await this.prisma.event.updateMany({
      where: { id, organizationId },
      data: { cancellationTerms },
    })
    if (count !== 1) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
  }

  async savePhoto(
    eventId: string,
    photo: { fileName: string; contentType: PhotoContentType; data: Buffer },
  ): Promise<void> {
    const data = new Uint8Array(photo.data)
    await this.prisma.eventPhoto.upsert({
      where: { eventId },
      create: { eventId, ...photo, data },
      update: { ...photo, data },
    })
  }

  async deletePhoto(eventId: string): Promise<void> {
    await this.prisma.eventPhoto.deleteMany({ where: { eventId } })
  }

  async findPhoto(eventId: string): Promise<{ contentType: string; data: Uint8Array } | null> {
    return this.prisma.eventPhoto.findUnique({
      where: { eventId },
      select: { contentType: true, data: true },
    })
  }

  /** The event lock of `UnitOfWork.forEvent`, for a transaction that decides about another one. */
  async lock(tx: Transaction, id: string): Promise<void> {
    await prismaTransaction(tx).$queryRaw`SELECT id FROM event WHERE id = ${id} FOR UPDATE`
  }

  /**
   * Deletes the event with its terms and rooms, but only while it has no application;
   * the condition is part of the delete, so an application arriving meanwhile wins.
   */
  async deleteWithoutApplications(tx: Transaction, id: string): Promise<boolean> {
    const client = prismaTransaction(tx)
    // The lock a submission holds: its application must be committed before the delete checks.
    await this.lock(tx, id)
    const { count } = await client.event.deleteMany({
      where: { id, applications: { none: {} } },
    })
    return count === 1
  }

  async findOrganizationEvents(
    tx: Transaction,
    organizationId: string,
  ): Promise<StoredEvent["organizationEvents"]> {
    return prismaTransaction(tx).organization.findUniqueOrThrow({
      where: { id: organizationId },
      select: organizationEvents,
    })
  }

  /**
   * Changes the evaluation mode unless the event is locked (US-101). The check runs under the
   * event lock that applications and room writes take too, so it cannot race an opening write.
   */
  async setEvaluationMode(
    id: string,
    organizationId: string,
    evaluationMode: EvaluationMode,
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM event WHERE id = ${id} AND "organizationId" = ${organizationId} FOR UPDATE`
      const row = await tx.event.findFirst({
        where: { id, organizationId },
        include: { _count: { select: { applications: true } } },
      })
      if (!row) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
      if (row.evaluationMode === evaluationMode && !row.evaluationModePending) return
      if (isEvaluationModeLocked({ applicationCount: row._count.applications })) {
        throw new AppException(HttpStatus.CONFLICT, "EVALUATION_MODE_LOCKED")
      }
      // Choosing or confirming a mode is what completes the "choose the mode" step (US-560).
      await tx.event.update({
        where: { id },
        data: { evaluationMode, evaluationModePending: false },
      })
    })
  }
}
