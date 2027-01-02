import { PrismaService } from "@/core/prisma/prisma.service"
import { Prisma } from "@/generated/prisma/client"
import { computeTermOwed } from "@/modules/applications/domain/pricing"
import { BOARD_VISIBLE_STATUSES } from "@/modules/board/domain/visibility"
import {
  buildNotification,
  isoDay,
  NewNotification,
  Notification,
  NotificationKind,
  NotificationParams,
} from "@/modules/notifications/domain/notification"
import { Injectable } from "@nestjs/common"

type Row = Prisma.NotificationGetPayload<object>

const toDomain = (row: Row): Notification => ({
  id: row.id,
  type: row.type,
  kind: row.kind as NotificationKind,
  applicationId: row.applicationId,
  params: row.params as NotificationParams,
  createdAt: row.createdAt,
  readAt: row.readAt,
})

// Contextual notifications are read where they appear, independently of the bell.
const bellOnly = (excludedKinds: NotificationKind[] = []): Prisma.NotificationWhereInput => ({
  kind: { not: { startsWith: "CONTEXT_" }, notIn: excludedKinds },
})

/**
 * What the user sees of the bell. A board post notification goes away from it once the account no
 * longer sees the post (its application was cancelled), so it never leads to a missing page.
 */
const shownTo = (
  userId: string,
  excludedKinds: NotificationKind[],
): Prisma.NotificationWhereInput => ({
  ...bellOnly(excludedKinds),
  userId,
  OR: [
    { type: { not: "BOARD" } },
    {
      eventPost: {
        terms: {
          some: {
            term: {
              cancelledAt: null,
              applicationTerms: {
                some: { status: { in: [...BOARD_VISIBLE_STATUSES] }, application: { userId } },
              },
            },
          },
        },
      },
    },
  ],
})

/**
 * Access to notifications for the bell. `create` and `notifyPayment` take the
 * transaction client of the change they describe, so the notification exists only if the change
 * does: the callers (status change, payments, the participant's own cancellation) share them
 * instead of each writing their own rows.
 */
@Injectable()
export class NotificationsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Writes a notification in the transaction of the change; a null one (no account) is skipped. */
  async create(tx: Prisma.TransactionClient, notification: NewNotification | null): Promise<void> {
    if (!notification) return
    await tx.notification.create({
      data: { ...notification, params: notification.params },
    })
  }

  /** The same for many recipients in one statement (a board post, US-118). */
  async createMany(
    tx: Prisma.TransactionClient,
    notifications: (NewNotification | null)[],
  ): Promise<void> {
    const rows = notifications.filter((row): row is NewNotification => row !== null)
    if (rows.length === 0) return
    await tx.notification.createMany({
      data: rows.map((notification) => ({ ...notification, params: notification.params })),
    })
  }

  /** Writes the organizer's application-edit notification for the shared bell. */
  async notifyOrganizersOfApplicationEdit(
    tx: Prisma.TransactionClient,
    input: {
      organizationId: string
      applicationId: string
      eventId: string
      eventName: string
      participantName: string
    },
  ): Promise<void> {
    const members = await tx.organizationMember.findMany({
      where: { organizationId: input.organizationId, user: { accountType: "ORGANIZER" } },
      select: { userId: true },
    })
    await tx.notification.createMany({
      data: members.map((member) => ({
        userId: member.userId,
        type: "REQUEST" as const,
        kind: "APPLICATION_EDITED",
        applicationId: input.applicationId,
        params: {
          eventId: input.eventId,
          eventName: input.eventName,
          participantName: input.participantName,
        },
      })),
    })
  }

  /**
   * One PAYMENT notification per term a receipt touched, with what is owed in the term after the
   * change. Call it after the payment rows are written (or cancelled).
   */
  async notifyPayment(
    tx: Prisma.TransactionClient,
    input: {
      applicationId: string
      organizationId: string
      kind: Extract<NotificationKind, "PAYMENT_RECORDED" | "PAYMENT_CANCELLED" | "PAYMENT_REFUNDED">
      /** The rows of the receipt: the application term and the signed amount of each. */
      rows: { applicationTermId: string; amountCzk: number }[]
    },
  ): Promise<void> {
    const application = await tx.application.findFirst({
      where: { id: input.applicationId, organizationId: input.organizationId },
      include: {
        event: { select: { name: true } },
        terms: {
          include: {
            term: { select: { startsOn: true, endsOn: true } },
            payments: { where: { cancelledAt: null }, select: { amountCzk: true } },
          },
        },
      },
    })
    if (!application?.userId) return

    const perTerm = new Map<string, number>()
    for (const row of input.rows)
      perTerm.set(row.applicationTermId, (perTerm.get(row.applicationTermId) ?? 0) + row.amountCzk)

    for (const [applicationTermId, amountCzk] of perTerm) {
      const term = application.terms.find((candidate) => candidate.id === applicationTermId)
      if (!term) continue
      await this.create(
        tx,
        buildNotification({
          userId: application.userId,
          applicationId: application.id,
          kind: input.kind,
          params: {
            eventName: application.event.name,
            participantName: `${application.firstName} ${application.lastName}`,
            termStartsOn: isoDay(term.term.startsOn),
            termEndsOn: isoDay(term.term.endsOn),
            amountCzk: Math.abs(amountCzk),
            owedCzk: Math.max(0, computeTermOwed(term, term.payments)),
          },
        }),
      )
    }
  }

  /** The user's notifications, newest first. */
  async listForUser(
    userId: string,
    excludedKinds: NotificationKind[] = [],
  ): Promise<Notification[]> {
    const rows = await this.prisma.notification.findMany({
      where: shownTo(userId, excludedKinds),
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    })
    return rows.map(toDomain)
  }

  async countUnread(userId: string, excludedKinds: NotificationKind[] = []): Promise<number> {
    return this.prisma.notification.count({
      where: { ...shownTo(userId, excludedKinds), readAt: null },
    })
  }

  /** Marks one of the user's notifications as read; false when it is not theirs or does not exist. */
  async markRead(userId: string, id: string): Promise<boolean> {
    const result = await this.prisma.notification.updateMany({
      where: { ...bellOnly(), id, userId, readAt: null },
      data: { readAt: new Date() },
    })
    if (result.count > 0) return true
    return (await this.prisma.notification.count({ where: { ...bellOnly(), id, userId } })) > 0
  }

  async markAllRead(userId: string, excludedKinds: NotificationKind[] = []): Promise<void> {
    await this.prisma.notification.updateMany({
      where: { ...bellOnly(excludedKinds), userId, readAt: null },
      data: { readAt: new Date() },
    })
  }
}
