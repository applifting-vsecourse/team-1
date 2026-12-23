import { PrismaService } from "@/core/prisma/prisma.service"
import { prismaTransaction, Transaction } from "@/core/prisma/unit-of-work"
import { Prisma } from "@/generated/prisma/client"
import {
  LockedRequirementsWarning,
  RequirementsChanges,
  RequirementsWarningReference,
  WarningMember,
} from "@/modules/notifications/domain/locked-requirements-warning"
import { Injectable } from "@nestjs/common"

const KIND = "CONTEXT_LOCKED_REQUIREMENTS_CHANGED"

type EventScope = { organizationId: string; eventId: string }
type TermScope = EventScope & { termId: string }

export type ApplicationRequirementsScope = EventScope & { applicationId: string; termId?: string }

export type LockedRequirementAssignment = {
  id: string
  applicationTermId: string
  termId: string
}

type WarningWrite = LockedRequirementAssignment & RequirementsChanges & { warningId: string }

function requirementsChanges(params: Record<string, unknown>): RequirementsChanges {
  return {
    roommateWishesChanged: params.roommateWishesChanged === true,
    individualAccommodationChanged: params.individualAccommodationChanged === true,
  }
}

function unread(scope: EventScope, termId?: string): Prisma.NotificationWhereInput {
  return {
    kind: KIND,
    readAt: null,
    application: { eventId: scope.eventId, organizationId: scope.organizationId },
    ...(termId ? { params: { path: ["termId"], equals: termId } } : {}),
  }
}

@Injectable()
export class LockedRequirementsNotificationsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async list(scope: TermScope): Promise<Map<string, LockedRequirementsWarning>> {
    const rows = await this.prisma.notification.findMany({
      where: unread(scope, scope.termId),
      select: { params: true },
    })
    const warnings = new Map<string, LockedRequirementsWarning>()
    for (const { params } of rows) {
      if (!params || typeof params !== "object" || Array.isArray(params)) continue
      const { assignmentId, warningId } = params
      if (typeof assignmentId !== "string" || typeof warningId !== "string") continue
      warnings.set(assignmentId, {
        id: warningId,
        ...requirementsChanges(params),
      })
    }
    return warnings
  }

  async findLockedAssignments(
    tx: Transaction,
    scope: ApplicationRequirementsScope,
  ): Promise<LockedRequirementAssignment[]> {
    const assignments = await prismaTransaction(tx).roomAssignment.findMany({
      where: {
        organizationId: scope.organizationId,
        isLocked: true,
        applicationTerm: {
          applicationId: scope.applicationId,
          termId: scope.termId,
          term: { eventId: scope.eventId, cancelledAt: null },
        },
      },
      select: { id: true, applicationTermId: true, applicationTerm: { select: { termId: true } } },
    })
    return assignments.flatMap(({ applicationTerm, applicationTermId, ...assignment }) =>
      applicationTerm && applicationTermId
        ? [{ ...assignment, applicationTermId, termId: applicationTerm.termId }]
        : [],
    )
  }

  async findMembers(tx: Transaction, organizationId: string): Promise<WarningMember[]> {
    const members = await prismaTransaction(tx).organizationMember.findMany({
      where: { organizationId },
      select: { user: { select: { id: true, accountType: true } } },
    })
    return members.map(({ user }) => user)
  }

  private unreadForAssignment(
    scope: ApplicationRequirementsScope,
    assignment: LockedRequirementAssignment,
  ): Prisma.NotificationWhereInput {
    return {
      ...unread(scope, assignment.termId),
      applicationId: scope.applicationId,
      AND: [{ params: { path: ["assignmentId"], equals: assignment.id } }],
    }
  }

  async findPendingChanges(
    tx: Transaction,
    scope: ApplicationRequirementsScope,
    assignment: LockedRequirementAssignment,
  ): Promise<RequirementsChanges | undefined> {
    const pending = await prismaTransaction(tx).notification.findFirst({
      where: this.unreadForAssignment(scope, assignment),
      select: { params: true },
    })
    const params = pending?.params
    if (params && typeof params === "object" && !Array.isArray(params)) {
      return requirementsChanges(params)
    }
  }

  async saveWarning(
    tx: Transaction,
    scope: ApplicationRequirementsScope,
    warning: WarningWrite,
    organizerIds: string[],
  ): Promise<void> {
    const db = prismaTransaction(tx)
    const { id, termId, ...details } = warning
    await db.notification.updateMany({
      where: this.unreadForAssignment(scope, warning),
      data: { readAt: new Date() },
    })
    await db.notification.createMany({
      data: organizerIds.map((userId) => ({
        userId,
        type: "REQUEST",
        kind: KIND,
        applicationId: scope.applicationId,
        params: { eventId: scope.eventId, termId, assignmentId: id, ...details },
      })),
    })
  }

  async dismissForAssignment(
    tx: Transaction,
    scope: EventScope,
    applicationTermId: string,
  ): Promise<void> {
    await prismaTransaction(tx).notification.updateMany({
      where: {
        ...unread(scope),
        params: { path: ["applicationTermId"], equals: applicationTermId },
      },
      data: { readAt: new Date() },
    })
  }

  async acknowledge(
    tx: Transaction,
    scope: TermScope,
    warnings: RequirementsWarningReference[],
  ): Promise<void> {
    await prismaTransaction(tx).notification.updateMany({
      where: {
        ...unread(scope, scope.termId),
        OR: warnings.map(({ applicationTermId, warningId }) => ({
          AND: [
            { params: { path: ["applicationTermId"], equals: applicationTermId } },
            { params: { path: ["warningId"], equals: warningId } },
          ],
        })),
      },
      data: { readAt: new Date() },
    })
  }
}
