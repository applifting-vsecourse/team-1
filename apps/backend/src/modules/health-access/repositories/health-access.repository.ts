import { PrismaService } from "@/core/prisma/prisma.service"
import { prismaTransaction, Transaction } from "@/core/prisma/unit-of-work"
import {
  HEALTH_ACCESS_PAGE_SIZE,
  HealthAccessEntry,
  HealthAccessKind,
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
  nextCursor: string | null
}

@Injectable()
export class HealthAccessRepository {
  constructor(private readonly prisma: PrismaService) {}

  async record(entries: HealthAccessEntry[], tx?: Transaction): Promise<void> {
    await recordHealthAccess(tx ? prismaTransaction(tx) : this.prisma, entries)
  }

  /** Newest first; the cursor is the id of the last row seen, so rows added meanwhile do not repeat. */
  async page(
    organizationId: string,
    applicationId: string,
    cursor: string | undefined,
  ): Promise<HealthAccessPage> {
    const where = { organizationId, applicationId }
    const [total, rows] = await Promise.all([
      this.prisma.healthAccessLog.count({ where }),
      this.prisma.healthAccessLog.findMany({
        where,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take: HEALTH_ACCESS_PAGE_SIZE + 1,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        select: {
          id: true,
          kind: true,
          subject: true,
          actorName: true,
          createdAt: true,
          term: { select: { name: true, startsOn: true, endsOn: true } },
        },
      }),
    ])
    const items = rows.slice(0, HEALTH_ACCESS_PAGE_SIZE)
    return {
      total,
      items,
      nextCursor:
        rows.length > HEALTH_ACCESS_PAGE_SIZE ? (items[items.length - 1]?.id ?? null) : null,
    }
  }
}
