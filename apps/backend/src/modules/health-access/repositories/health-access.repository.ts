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
}

@Injectable()
export class HealthAccessRepository {
  constructor(private readonly prisma: PrismaService) {}

  async record(entries: HealthAccessEntry[], tx?: Transaction): Promise<void> {
    await recordHealthAccess(tx ? prismaTransaction(tx) : this.prisma, entries)
  }

  /** Newest first; `page` starts at 1. */
  async page(
    organizationId: string,
    applicationId: string,
    page: number,
  ): Promise<HealthAccessPage> {
    const where = { organizationId, applicationId }
    const [total, items] = await Promise.all([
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
    ])
    return { total, items }
  }
}
