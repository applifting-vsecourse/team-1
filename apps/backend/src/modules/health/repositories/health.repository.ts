import { PrismaService } from "@/core/prisma/prisma.service"
import { Prisma } from "@/generated/prisma/client"
import { OrganizerEditor } from "@/modules/applications/domain/application-scope"
import { isMealsEditable } from "@/modules/applications/domain/edit-window"
import { todayInPrague } from "@/modules/applications/domain/waitlist-expiry"
import { logOrganizerEdit } from "@/modules/applications/repositories/application-edit-log"
import { recordHealthAccess } from "@/modules/health-access/repositories/health-access-log"
import { HealthRecord } from "@/modules/health/domain/health"
import { AppException } from "@/shared/errors/app.exception"
import { HttpStatus, Injectable } from "@nestjs/common"

const select = {
  id: true,
  organizationId: true,
  firstName: true,
  lastName: true,
  event: { select: { name: true } },
  noHealthRestriction: true,
  terms: { select: { status: true, term: { select: { endsOn: true, cancelledAt: true } } } },
  health: { select: { note: true, consentAt: true } },
  changeRequests: {
    where: { kind: "HEALTH", status: "PENDING" },
    take: 1,
    select: { healthNote: true, createdAt: true },
  },
} as const

/** What the history says: the screen translates the tokens, the note itself is never stored there. */
export const HEALTH_WRITTEN = "WRITTEN"
export const HEALTH_NO_RESTRICTION = "NO_RESTRICTION"
const HEALTH_UNSET = "UNSET"

/** The only place of the health restriction that touches the database. */
@Injectable()
export class HealthRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** `null` when the application does not exist or is not attached to this account. */
  async findOfUser(userId: string, applicationId: string): Promise<HealthRecord | null> {
    const row = await this.prisma.application.findFirst({
      where: { id: applicationId, userId },
      select,
    })
    return row ? toRecord(row) : null
  }

  /** For the organizer; the caller has already checked the organization's access. */
  async findOfOrganization(
    organizationId: string,
    applicationId: string,
  ): Promise<HealthRecord | null> {
    const row = await this.prisma.application.findFirst({
      where: { id: applicationId, organizationId },
      select,
    })
    return row ? toRecord(row) : null
  }

  async save(
    organizationId: string,
    applicationId: string,
    note: string,
    consentAt: Date,
    actor: OrganizerEditor,
    isOrganizer: boolean,
  ): Promise<void> {
    // The unique `applicationId` makes the first fill atomic: a concurrent second write fails
    // instead of overwriting data that is already filled in. The application row is locked first,
    // so it serializes with `confirmNoRestriction`.
    try {
      await this.prisma.$transaction(async (tx) => {
        await lockApplication(tx, applicationId)
        await tx.applicationHealth.create({
          data: { organizationId, applicationId, note, consentAt },
        })
        // A restriction entered later always cancels the "no restriction" confirmation (US-150).
        await tx.application.update({
          where: { id: applicationId },
          data: { noHealthRestriction: false },
        })
        // The history shows only what an organizer wrote for the participant; the access log shows every writer.
        if (isOrganizer) {
          await this.logWritten(tx, organizationId, applicationId, actor, HEALTH_WRITTEN)
        }
        await recordHealth(tx, organizationId, applicationId, actor, "ENTERED")
      })
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new AppException(HttpStatus.CONFLICT, "HEALTH_CHANGE_REQUEST_REQUIRED")
      }
      throw error
    }
  }

  /**
   * The participant withdraws the "no restriction" confirmation, only while no note exists: under
   * the application row lock, so a note saved meanwhile by the organizer survives (D-122).
   */
  async clearOwnConfirmation(
    organizationId: string,
    applicationId: string,
    actor: OrganizerEditor,
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await lockApplication(tx, applicationId)
      if ((await tx.applicationHealth.count({ where: { applicationId } })) > 0) {
        throw new AppException(HttpStatus.CONFLICT, "HEALTH_CHANGE_REQUEST_REQUIRED")
      }
      const changed = await tx.application.updateMany({
        where: { id: applicationId, organizationId, noHealthRestriction: true },
        data: { noHealthRestriction: false },
      })
      if (changed.count > 0) {
        await recordHealth(tx, organizationId, applicationId, actor, "CHANGED")
      }
    })
  }

  /** D-227: withdraws the confirmation while the last open term still allows editing. */
  async clearOrganizerConfirmation(
    organizationId: string,
    applicationId: string,
    editor: OrganizerEditor,
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await lockApplication(tx, applicationId)
      const row = await tx.application.findFirst({
        where: { id: applicationId, organizationId },
        select: {
          noHealthRestriction: true,
          health: { select: { applicationId: true } },
          terms: select.terms,
        },
      })
      if (!row) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN")
      if (row.health) throw new AppException(HttpStatus.CONFLICT, "HEALTH_CHANGE_REQUEST_REQUIRED")
      if (!areTermsEditable(row.terms))
        throw new AppException(HttpStatus.CONFLICT, "HEALTH_EDIT_CLOSED")
      if (!row.noHealthRestriction)
        throw new AppException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED", "Invalid health input")
      await tx.application.update({
        where: { id: applicationId },
        data: { noHealthRestriction: false },
      })
      await logOrganizerEdit(tx, {
        organizationId,
        applicationId,
        editor,
        field: "health",
        termId: null,
        from: HEALTH_NO_RESTRICTION,
        to: HEALTH_UNSET,
      })
      await recordHealth(tx, organizationId, applicationId, editor, "CHANGED")
    })
  }

  /**
   * Confirms "no restriction" (US-150) only while no note exists. Under the application row lock,
   * so a note saved meanwhile (another tab) wins and the confirmation is refused, never kept
   * next to a note.
   */
  async confirmNoRestriction(
    organizationId: string,
    applicationId: string,
    actor: OrganizerEditor,
    isOrganizer: boolean,
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await lockApplication(tx, applicationId)
      if ((await tx.applicationHealth.count({ where: { applicationId } })) > 0) {
        throw new AppException(HttpStatus.CONFLICT, "HEALTH_CHANGE_REQUEST_REQUIRED")
      }
      const changed = await tx.application.updateMany({
        where: { id: applicationId, organizationId, noHealthRestriction: false },
        data: { noHealthRestriction: true },
      })
      if (changed.count === 0) return
      if (isOrganizer) {
        await this.logWritten(tx, organizationId, applicationId, actor, HEALTH_NO_RESTRICTION)
      }
      await recordHealth(tx, organizationId, applicationId, actor, "ENTERED")
    })
  }

  /** The history says that the organizer wrote it, never what (the note is sensitive, D-122). */
  private async logWritten(
    tx: Prisma.TransactionClient,
    organizationId: string,
    applicationId: string,
    editor: OrganizerEditor,
    to: string,
  ): Promise<void> {
    await logOrganizerEdit(tx, {
      organizationId,
      applicationId,
      editor,
      field: "health",
      termId: null,
      from: null,
      to,
    })
  }

  async findOrganizationId(userId: string, applicationId: string): Promise<string | null> {
    const row = await this.prisma.application.findFirst({
      where: { id: applicationId, userId },
      select: { organizationId: true },
    })
    return row?.organizationId ?? null
  }
}

/** The access log of the health restriction, in the transaction of the write it records. */
function recordHealth(
  tx: Prisma.TransactionClient,
  organizationId: string,
  applicationId: string,
  actor: OrganizerEditor,
  kind: "ENTERED" | "CHANGED",
): Promise<void> {
  return recordHealthAccess(tx, [
    { organizationId, applicationId, actor, kind, subject: "HEALTH", termId: null },
  ])
}

/** `SELECT … FOR UPDATE` on the application row: concurrent health writes of it queue up. */
async function lockApplication(tx: Prisma.TransactionClient, applicationId: string): Promise<void> {
  await tx.$queryRaw`SELECT id FROM "application" WHERE id = ${applicationId} FOR UPDATE`
}

type HealthTerm = { status: string; term: { endsOn: Date; cancelledAt: Date | null } }

function areTermsEditable(terms: HealthTerm[]): boolean {
  return isMealsEditable(
    terms.map(({ status, term }) => ({ status, ...term })),
    todayInPrague(new Date()),
  )
}

function toRecord(row: {
  id: string
  firstName: string
  lastName: string
  event: { name: string }
  noHealthRestriction: boolean
  terms: HealthTerm[]
  health: { note: string; consentAt: Date } | null
  changeRequests: { healthNote: string | null; createdAt: Date }[]
}): HealthRecord {
  return {
    applicationId: row.id,
    eventName: row.event.name,
    firstName: row.firstName,
    lastName: row.lastName,
    note: row.health?.note ?? null,
    // Never reported next to a note, even if the two were ever stored together.
    noRestriction: row.noHealthRestriction && row.health === null,
    consentAt: row.health?.consentAt ?? null,
    editable: areTermsEditable(row.terms),
    pendingRequest: row.changeRequests[0]
      ? { note: row.changeRequests[0].healthNote ?? "", createdAt: row.changeRequests[0].createdAt }
      : null,
  }
}
