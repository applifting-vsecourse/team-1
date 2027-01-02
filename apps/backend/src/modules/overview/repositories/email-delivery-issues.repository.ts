import { DELIVERY_ISSUES } from "@/core/email/queue/domain/delivery-issue"
import { PrismaService } from "@/core/prisma/prisma.service"
import { EmailJobTemplate, Prisma } from "@/generated/prisma/client"
import { Injectable } from "@nestjs/common"

export type EmailDeliveryIssueCounts = { failed: number; uncertain: number }

export type EmailDeliveryIssue = {
  id: string
  applicationId: string
  recipient: string
  recipientName: string | null
  status: "FAILED" | "UNCERTAIN"
  template: EmailJobTemplate
  applicationChangeKind: string | null
  lastAttemptAt: Date
}

const DELIVERY_ISSUE_WINDOW_MS = 30 * 24 * 60 * 60 * 1000

function deliveryIssues(organizationId: string, eventId: string): Prisma.EmailJobWhereInput {
  const now = new Date()
  return {
    organizationId,
    eventId,
    updatedAt: { gte: new Date(now.getTime() - DELIVERY_ISSUE_WINDOW_MS), lte: now },
    OR: DELIVERY_ISSUES.map(({ status, excludedError }) =>
      excludedError === null
        ? { status }
        : { status, OR: [{ lastError: null }, { lastError: { not: excludedError } }] },
    ),
  }
}

const issueSelect = {
  id: true,
  applicationId: true,
  recipient: true,
  status: true,
  template: true,
  payload: true,
  updatedAt: true,
  application: { select: { user: { select: { name: true, email: true } } } },
} satisfies Prisma.EmailJobSelect

function applicationChangeKind(payload: Prisma.JsonValue): string | null {
  if (!payload || Array.isArray(payload) || typeof payload !== "object") return null
  const { data } = payload
  if (!data || Array.isArray(data) || typeof data !== "object") return null
  return typeof data.kind === "string" ? data.kind : null
}

@Injectable()
export class EmailDeliveryIssuesRepository {
  constructor(private readonly prisma: PrismaService) {}

  async count(organizationId: string, eventId: string): Promise<EmailDeliveryIssueCounts> {
    const groups = await this.prisma.emailJob.groupBy({
      by: ["status"],
      where: deliveryIssues(organizationId, eventId),
      _count: { _all: true },
    })
    return {
      failed: groups.find(({ status }) => status === "FAILED")?._count._all ?? 0,
      uncertain: groups.find(({ status }) => status === "UNCERTAIN")?._count._all ?? 0,
    }
  }

  async list(organizationId: string, eventId: string): Promise<EmailDeliveryIssue[]> {
    const jobs = await this.prisma.emailJob.findMany({
      where: deliveryIssues(organizationId, eventId),
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      select: issueSelect,
    })
    return jobs.map<EmailDeliveryIssue>(
      ({ id, applicationId, recipient, status, template, payload, updatedAt, application }) => ({
        id,
        applicationId,
        recipient,
        recipientName: application.user?.email === recipient ? application.user.name : null,
        status: status === "UNCERTAIN" ? "UNCERTAIN" : "FAILED",
        template,
        applicationChangeKind:
          template === "APPLICATION_CHANGE" ? applicationChangeKind(payload) : null,
        // The terminal write records the outcome and clears the worker lease.
        lastAttemptAt: updatedAt,
      }),
    )
  }
}
