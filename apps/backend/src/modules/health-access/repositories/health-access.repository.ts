import { PrismaService } from "@/core/prisma/prisma.service"
import { prismaTransaction, Transaction } from "@/core/prisma/unit-of-work"
import {
  HEALTH_ACCESS_PAGE_SIZE,
  HealthAccessEntry,
  HealthAccessKind,
  HealthAccessOwner,
  HealthAccessSubject,
} from "@/modules/health-access/domain/health-access"
import { recordHealthAccess } from "@/modules/health-access/repositories/health-access-log"
import { Injectable } from "@nestjs/common"

export type HealthAccessRow = {
  id: string
  kind: HealthAccessKind
  subject: HealthAccessSubject
  term: { name: string | null; startsOn: Date; endsOn: Date } | null
  actorName: string
  createdAt: Date
}

export type HealthAccessPage = {
  total: number
  items: HealthAccessRow[]
}

@Injectable()
export class HealthAccessRepository {
  constructor(private readonly prisma: PrismaService) {}

  async record(entries: HealthAccessEntry[], tx?: Transaction): Promise<void> {
    await recordHealthAccess(tx ? prismaTransaction(tx) : this.prisma, entries)
  }

  /**
   * Newest first; `page` starts at 1. `upTo` pins the pages to what existed when the first one was
   * read, so a record written meanwhile does not push rows onto the next page. Null when `upTo` is
   * not a record of this owner.
   */
  async page(
    organizationId: string,
    owner: HealthAccessOwner,
    page: number,
    upTo?: string,
  ): Promise<HealthAccessPage | null> {
    const scope = { organizationId, ...owner }
    const newest =
      upTo === undefined
        ? undefined
        : await this.prisma.healthAccessLog.findFirst({
            where: { ...scope, id: upTo },
            select: { id: true, createdAt: true },
          })
    if (newest === null) return null
    const where = {
      ...scope,
      ...(newest && {
        OR: [
          { createdAt: { lt: newest.createdAt } },
          { createdAt: newest.createdAt, id: { lte: newest.id } },
        ],
      }),
    }
    // One snapshot: the count alone decides whether there is a next page.
    const [total, items] = await this.prisma.$transaction(
      [
        this.prisma.healthAccessLog.count({ where }),
        this.prisma.healthAccessLog.findMany({
          where,
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          take: HEALTH_ACCESS_PAGE_SIZE,
          skip: (page - 1) * HEALTH_ACCESS_PAGE_SIZE,
          select: {
            id: true,
            kind: true,
            subject: true,
            actorName: true,
            createdAt: true,
            term: { select: { name: true, startsOn: true, endsOn: true } },
          },
        }),
      ],
      { isolationLevel: "RepeatableRead" },
    )
    return { total, items }
  }
}
