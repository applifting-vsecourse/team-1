import { PrismaService } from "@/core/prisma/prisma.service"
import { Prisma } from "@/generated/prisma/client"
import { computeVisibleRoomBeds } from "@/modules/applications/domain/capacity"
import {
  FIXED_PAYMENT_DATE_SELECT,
  LATEST_CONFIRMATION_SELECT,
  PAYMENT_PERIOD_SELECT,
  toPaymentPeriod,
} from "@/modules/applications/repositories/payment-period.select"
import { MyApplicationRecord, RoomOccupancy } from "@/modules/participants/domain/my-application"
import { toPragueWallTime } from "@/shared/domain/prague-wall-time"
import { Injectable } from "@nestjs/common"

const include = {
  _count: { select: { mealOptions: true } },
  health: { select: { id: true } },
  event: {
    select: {
      name: true,
      contactEmail: true,
      contactPhone: true,
      ...PAYMENT_PERIOD_SELECT,
      paymentsEnabled: true,
      documentsLogisticsEnabled: true,
      economicsEnabled: true,
    },
  },
  organization: { select: { name: true, bankAccount: true } },
  terms: {
    include: {
      term: {
        include: {
          paymentDateChanges: FIXED_PAYMENT_DATE_SELECT.paymentDateChanges,
          _count: { select: { transports: true } },
        },
      },
      roomAssignment: { select: { room: { select: { name: true } } } },
      payments: {
        where: { cancelledAt: null },
        select: { amountCzk: true, source: true, createdAt: true },
      },
      statusChanges: LATEST_CONFIRMATION_SELECT,
    },
  },
} as const

const roomDetailSelect = (applicationId: string) =>
  ({
    name: true,
    capacity: true,
    extraBeds: true,
    _count: { select: { assignments: true } },
    assignments: {
      where: {
        room: { term: { roomsPublishedAt: { not: null }, cancelledAt: null } },
        applicationTerm: {
          status: "CONFIRMED",
          OR: [{ applicationId }, { application: { individualAccommodation: false } }],
        },
      },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: {
        applicationTermId: true,
        applicationTerm: {
          select: { application: { select: { firstName: true, lastName: true } } },
        },
      },
    },
  }) satisfies Prisma.RoomSelect

const detailInclude = (applicationId: string) =>
  ({
    ...include,
    terms: {
      include: {
        ...include.terms.include,
        transport: { select: { kind: true, name: true } },
        roomAssignment: { select: { room: { select: roomDetailSelect(applicationId) } } },
      },
    },
  }) satisfies Prisma.ApplicationInclude

type Row = Prisma.ApplicationGetPayload<{ include: typeof include }>
type DetailRow = Prisma.ApplicationGetPayload<{ include: ReturnType<typeof detailInclude> }>
type DetailRoom = Prisma.RoomGetPayload<{ select: ReturnType<typeof roomDetailSelect> }>

function roomOccupancy(room: DetailRoom, ownApplicationTermId: string): RoomOccupancy {
  // The organizing team is never listed (D-372); its beds are only not free, via the count below.
  const occupants = room.assignments
    .flatMap(({ applicationTermId, applicationTerm }) =>
      applicationTerm
        ? [
            {
              firstName: applicationTerm.application.firstName,
              initials:
                `${Array.from(applicationTerm.application.firstName)[0] ?? ""}${Array.from(applicationTerm.application.lastName)[0] ?? ""}`.toUpperCase(),
              isSelf: applicationTermId === ownApplicationTermId,
            },
          ]
        : [],
    )
    .sort((a, b) => Number(b.isSelf) - Number(a.isSelf))
  return {
    beds: computeVisibleRoomBeds(room, room._count.assignments, occupants.length),
    occupants,
  }
}

/**
 * One snapshot: relations are read by separate queries, so a payment period read before a change
 * would misdate a confirmation read after it.
 */
const SNAPSHOT = { isolationLevel: "RepeatableRead" } as const

/** The only place of the participant's application overview that touches the database. */
@Injectable()
export class MyApplicationsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Newest first. Only applications attached to this account. */
  async findAllOfUser(userId: string): Promise<MyApplicationRecord[]> {
    const rows = await this.prisma.$transaction(
      (tx) =>
        tx.application.findMany({
          where: { userId },
          include,
          orderBy: { submittedAt: "desc" },
        }),
      SNAPSHOT,
    )
    return rows.map(toRecord)
  }

  /** `null` when the application does not exist or belongs to someone else. */
  async findOneOfUser(userId: string, applicationId: string): Promise<MyApplicationRecord | null> {
    const row = await this.prisma.$transaction(
      (tx) =>
        tx.application.findFirst({
          where: { id: applicationId, userId },
          include: detailInclude(applicationId),
        }),
      SNAPSHOT,
    )
    return row ? toRecord(row) : null
  }
}

function toRecord(row: Row | DetailRow): MyApplicationRecord {
  return {
    id: row.id,
    number: row.number,
    submittedAt: row.submittedAt,
    firstName: row.firstName,
    lastName: row.lastName,
    individualAccommodation: row.individualAccommodation,
    eventName: row.event.name,
    eventId: row.eventId,
    applicantEmail: row.email,
    birthDate: row.birthDate.toISOString().slice(0, 10),
    gender: row.gender,
    bankAccount: row.organization.bankAccount,
    paymentPeriod: toPaymentPeriod(row.event),
    modules: {
      payments: row.event.paymentsEnabled,
      documentsLogistics: row.event.documentsLogisticsEnabled,
      economics: row.event.economicsEnabled,
    },
    organizationName: row.organization.name,
    contactEmail: row.event.contactEmail,
    contactPhone: row.event.contactPhone,
    mealsFilled:
      row._count.mealOptions > 0 ||
      Boolean(row.allergies?.trim()) ||
      Boolean(row.specialRequest?.trim()) ||
      row.noMealRestrictions,
    healthFilled: row.health !== null || row.noHealthRestriction,
    terms: row.terms.map(
      ({
        id,
        term,
        status,
        priceCzk,
        payments,
        statusChanges,
        evaluatedAt,
        paymentPeriodStartedAt,
        transportId,
        roomAssignment,
        roomWishes,
        noRoomWishes,
        lateArrivalAt,
        earlyDepartureAt,
        ...details
      }) => ({
        termId: term.id,
        termNumber: term.number,
        name: term.name,
        startsOn: term.startsOn,
        endsOn: term.endsOn,
        status,
        priceCzk,
        payments,
        // A term confirmed without a recorded change (older data) counts from its evaluation.
        confirmedAt: statusChanges[0]?.createdAt ?? evaluatedAt,
        paymentPeriodStartedAt,
        fixedPaymentDate: term,
        // A cancelled term keeps the status of its applications, but nothing is arranged for it.
        transportOffered: term.cancelledAt === null && term._count.transports > 0,
        transportDecided: transportId !== null,
        ...("transport" in details && details.transport ? { transport: details.transport } : {}),
        roomsPublished: term.roomsPublishedAt !== null,
        roomName: roomAssignment?.room.name ?? null,
        ...(status === "CONFIRMED" &&
        term.roomsPublishedAt !== null &&
        term.cancelledAt === null &&
        roomAssignment &&
        "assignments" in roomAssignment.room
          ? { roomOccupancy: roomOccupancy(roomAssignment.room, id) }
          : {}),
        termCancelled: term.cancelledAt !== null,
        roomWishes,
        noRoomWishes,
        lateArrival: lateArrivalAt && toPragueWallTime(lateArrivalAt),
        earlyDeparture: earlyDepartureAt && toPragueWallTime(earlyDepartureAt),
      }),
    ),
  }
}
