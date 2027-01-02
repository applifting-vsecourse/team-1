import { DELIVERY_ISSUES, deliveryIssueWindow } from "@/core/email/queue/domain/delivery-issue"
import { PrismaService } from "@/core/prisma/prisma.service"
import { EmailJobTemplate, Prisma } from "@/generated/prisma/client"
import { Injectable } from "@nestjs/common"

export type EmailDeliveryIssueCounts = { failed: number; uncertain: number; returned: number }

export type EmailDeliveryIssue = {
  id: string
  applicationId: string
  recipient: string
  recipientName: string | null
  status: (typeof DELIVERY_ISSUES)[number]["status"]
  template: EmailJobTemplate
  applicationChangeKind: string | null
  lastAttemptAt: Date
}

function deliveryIssues(organizationId: string, eventId: string): Prisma.EmailJobWhereInput {
  const window = deliveryIssueWindow(new Date())
  return {
    organizationId,
    eventId,
    OR: DELIVERY_ISSUES.map(({ status, excludedError }) => ({
      status,
      ...(status === "RETURNED" ? { returnedAt: window } : { updatedAt: window }),
      ...(excludedError === null
        ? {}
        : { OR: [{ lastError: null }, { lastError: { not: excludedError } }] }),
    })),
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
  returnedAt: true,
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
      returned: groups.find(({ status }) => status === "RETURNED")?._count._all ?? 0,
      uncertain: groups.find(({ status }) => status === "UNCERTAIN")?._count._all ?? 0,
    }
  }

  async list(organizationId: string, eventId: string): Promise<EmailDeliveryIssue[]> {
    const jobs = await this.prisma.emailJob.findMany({
      where: deliveryIssues(organizationId, eventId),
      select: issueSelect,
    })
    return jobs
      .map<EmailDeliveryIssue>(
        ({
          id,
          applicationId,
          recipient,
          status,
          template,
          payload,
          updatedAt,
          returnedAt,
          application,
        }) => ({
          id,
          applicationId,
          recipient,
          recipientName: application.user?.email === recipient ? application.user.name : null,
          status: status === "RETURNED" || status === "UNCERTAIN" ? status : "FAILED",
          template,
          applicationChangeKind:
            template === "APPLICATION_CHANGE" ? applicationChangeKind(payload) : null,
          // The terminal write records the outcome and clears the worker lease.
          lastAttemptAt: status === "RETURNED" && returnedAt ? returnedAt : updatedAt,
        }),
      )
      .sort(
        (a, b) => b.lastAttemptAt.getTime() - a.lastAttemptAt.getTime() || b.id.localeCompare(a.id),
      )
  }
}
