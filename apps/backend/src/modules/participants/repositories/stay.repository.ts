import { PrismaService } from "@/core/prisma/prisma.service"
import { prismaTransaction, Transaction } from "@/core/prisma/unit-of-work"
import { ApplicationScope, OrganizerEditor } from "@/modules/applications/domain/application-scope"
import { logOrganizerEdit } from "@/modules/applications/repositories/application-edit-log"
import { canWriteStay } from "@/modules/participants/domain/arrangement-rules"
import { toPragueWallTime } from "@/shared/domain/prague-wall-time"
import { Injectable } from "@nestjs/common"

type StoredStayRow = {
  id: string
  organizationId: string
  applicationId: string
  termId: string
  lateArrivalAt: Date | null
  earlyDepartureAt: Date | null
}

type StayWriteTarget = Pick<StoredStayRow, "id" | "organizationId" | "applicationId" | "termId"> & {
  current: Pick<StoredStayRow, "lateArrivalAt" | "earlyDepartureAt">
}

export type StayTarget =
  | { kind: "NOT_FOUND" }
  /** Cancelled or archived in the term, or the term itself was cancelled. */
  | { kind: "NOT_AVAILABLE" }
  | ({
      kind: "OK"
      startsOn: Date
      endsOn: Date
    } & StayWriteTarget)

/**
 * What is written to the history of the application when an organizer writes the stay: Prague wall
 * time, as typed, so the screen shows the same time in any time zone of the browser.
 */
const historyValue = (arrival: Date | null, departure: Date | null): string | null =>
  arrival || departure
    ? [arrival, departure].map((value) => (value ? toPragueWallTime(value) : "")).join("|")
    : null

/** The only place that reads or writes the arrival and departure of a participant's term. */
@Injectable()
export class StayRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findEventId(scope: ApplicationScope, applicationId: string): Promise<string | null> {
    const application = await this.prisma.application.findFirst({
      where: { id: applicationId, ...scope },
      select: { eventId: true },
    })
    return application?.eventId ?? null
  }

  findStoredStays(
    tx: Transaction,
    organizationId: string,
    termId: string,
  ): Promise<StoredStayRow[]> {
    return prismaTransaction(tx).applicationTerm.findMany({
      where: {
        organizationId,
        termId,
        OR: [{ lateArrivalAt: { not: null } }, { earlyDepartureAt: { not: null } }],
      },
      select: {
        id: true,
        organizationId: true,
        applicationId: true,
        termId: true,
        lateArrivalAt: true,
        earlyDepartureAt: true,
      },
    })
  }

  /** Finds the application in the term within `scope`; someone else's looks like a missing one. */
  async findTarget(
    tx: Transaction,
    scope: ApplicationScope,
    applicationId: string,
    termId: string,
  ): Promise<StayTarget> {
    const row = await prismaTransaction(tx).applicationTerm.findFirst({
      where: { applicationId, termId, application: scope },
      select: {
        id: true,
        status: true,
        organizationId: true,
        lateArrivalAt: true,
        earlyDepartureAt: true,
        term: { select: { cancelledAt: true, startsOn: true, endsOn: true } },
      },
    })
    if (!row) return { kind: "NOT_FOUND" }
    if (!canWriteStay({ status: row.status, termCancelled: row.term.cancelledAt !== null })) {
      return { kind: "NOT_AVAILABLE" }
    }
    return {
      kind: "OK",
      id: row.id,
      organizationId: row.organizationId,
      applicationId,
      termId,
      startsOn: row.term.startsOn,
      endsOn: row.term.endsOn,
      current: { lateArrivalAt: row.lateArrivalAt, earlyDepartureAt: row.earlyDepartureAt },
    }
  }

  /** `editor` is set when an organizer writes it: the history then says who. */
  async save(
    tx: Transaction,
    target: StayWriteTarget,
    lateArrivalAt: Date | null,
    earlyDepartureAt: Date | null,
    editor?: OrganizerEditor,
  ): Promise<void> {
    const db = prismaTransaction(tx)
    await db.applicationTerm.update({
      where: { id: target.id, organizationId: target.organizationId },
      data: { lateArrivalAt, earlyDepartureAt },
    })
    if (editor) {
      await logOrganizerEdit(db, {
        organizationId: target.organizationId,
        applicationId: target.applicationId,
        editor,
        field: "stay",
        termId: target.termId,
        from: historyValue(target.current.lateArrivalAt, target.current.earlyDepartureAt),
        to: historyValue(lateArrivalAt, earlyDepartureAt),
      })
    }
  }
}
