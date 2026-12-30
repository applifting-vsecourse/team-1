import { PrismaService } from "@/core/prisma/prisma.service"
import { prismaTransaction, Transaction } from "@/core/prisma/unit-of-work"
import { Prisma } from "@/generated/prisma/client"
import { ApplicationScope, OrganizerEditor } from "@/modules/applications/domain/application-scope"
import { logOrganizerEdit } from "@/modules/applications/repositories/application-edit-log"
import {
  canWriteRoomWishes,
  ROOM_WISHES_STATUSES,
} from "@/modules/participants/domain/arrangement-rules"
import { Injectable } from "@nestjs/common"

export type RoomWishesTarget =
  | { kind: "NOT_FOUND" }
  | { kind: "TERM_CANCELLED" }
  | { kind: "NOT_AVAILABLE" }
  | {
      kind: "OK"
      id: string
      organizationId: string
      eventId: string
      applicationId: string
      termId: string
      names: string[]
      noRoomWishes: boolean
      endsOn: Date
    }

type Target = Extract<RoomWishesTarget, { kind: "OK" }>

/** The history says "no wishes" with this token, the screen translates it. */
export const NO_ROOM_WISHES = "NO_WISHES"

const historyValue = (names: string[], noRoomWishes: boolean): string | null =>
  names.length > 0 ? names.join(", ") : noRoomWishes ? NO_ROOM_WISHES : null

/** The only place that reads or writes the roommate wishes of a participant's term. */
@Injectable()
export class RoomWishesRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findEvent(scope: ApplicationScope, applicationId: string): Promise<string | null> {
    const row = await this.prisma.application.findFirst({
      where: { id: applicationId, ...scope },
      select: { eventId: true },
    })
    return row?.eventId ?? null
  }

  /** Finds the application in the term within `scope`; someone else's looks like a missing one. */
  async findTarget(
    scope: ApplicationScope,
    applicationId: string,
    termId: string,
    transaction: Transaction,
  ): Promise<RoomWishesTarget> {
    const row = await prismaTransaction(transaction).applicationTerm.findFirst({
      where: { applicationId, termId, application: scope },
      select: {
        id: true,
        status: true,
        organizationId: true,
        roomWishes: true,
        noRoomWishes: true,
        application: { select: { individualAccommodation: true, eventId: true } },
        term: { select: { cancelledAt: true, endsOn: true } },
      },
    })
    if (!row) return { kind: "NOT_FOUND" }
    if (row.term.cancelledAt) return { kind: "TERM_CANCELLED" }
    // No room is arranged for an individually accommodated participant (US-38), so no wishes.
    if (
      !canWriteRoomWishes(
        { status: row.status, termCancelled: false },
        row.application.individualAccommodation,
      )
    )
      return { kind: "NOT_AVAILABLE" }
    return {
      kind: "OK",
      id: row.id,
      organizationId: row.organizationId,
      applicationId,
      eventId: row.application.eventId,
      termId,
      names: row.roomWishes,
      noRoomWishes: row.noRoomWishes,
      endsOn: row.term.endsOn,
    }
  }

  /** A stale step cannot overwrite names or resolve the step after publication. */
  async decline(
    transaction: Transaction,
    target: Target,
    scope: ApplicationScope,
    editor?: OrganizerEditor,
  ): Promise<boolean> {
    const tx = prismaTransaction(transaction)
    const { count } = await tx.applicationTerm.updateMany({
      where: {
        id: target.id,
        status: { in: [...ROOM_WISHES_STATUSES] },
        roomWishes: { isEmpty: true },
        application: { ...scope, individualAccommodation: false },
        term: { cancelledAt: null, roomsPublishedAt: null },
      },
      data: { noRoomWishes: true },
    })
    if (count > 0 && editor) await this.log(tx, target, editor, [], true)
    return count > 0
  }

  async save(
    transaction: Transaction,
    target: Target,
    names: string[],
    editor?: OrganizerEditor,
  ): Promise<void> {
    const tx = prismaTransaction(transaction)
    await tx.applicationTerm.update({
      where: { id: target.id },
      data: { roomWishes: names, noRoomWishes: false },
    })
    if (editor) await this.log(tx, target, editor, names, false)
  }

  private log(
    tx: Prisma.TransactionClient,
    target: Target,
    editor: OrganizerEditor,
    names: string[],
    noRoomWishes: boolean,
  ) {
    return logOrganizerEdit(tx, {
      organizationId: target.organizationId,
      applicationId: target.applicationId,
      editor,
      field: "roomWishes",
      termId: target.termId,
      from: historyValue(target.names, target.noRoomWishes),
      to: historyValue(names, noRoomWishes),
    })
  }
}
