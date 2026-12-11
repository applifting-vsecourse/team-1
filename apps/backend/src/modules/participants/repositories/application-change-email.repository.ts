import { PrismaService } from "@/core/prisma/prisma.service"
import { computeTermOwed } from "@/modules/applications/domain/pricing"
import { ChangeEmailBalances } from "@/modules/participants/domain/confirmation-email"
import { Injectable } from "@nestjs/common"

@Injectable()
export class ApplicationChangeEmailRepository {
  constructor(private readonly prisma: PrismaService) {}

  async balances(accessToken: string, statusChangeId?: string): Promise<ChangeEmailBalances> {
    // The confirmation token is unique to the application, including those in older queued jobs.
    const application = await this.prisma.application.findUnique({
      where: { accessToken },
      select: { id: true, organizationId: true },
    })
    if (!application) return { terms: [] }
    const { id: applicationId, organizationId } = application
    const current = await this.prisma.applicationTerm.findMany({
      where: { status: "CONFIRMED", applicationId, organizationId },
      select: {
        status: true,
        priceCzk: true,
        term: { select: { number: true } },
        payments: { where: { organizationId, cancelledAt: null }, select: { amountCzk: true } },
        statusChanges: statusChangeId
          ? { where: { id: statusChangeId, organizationId }, select: { id: true } }
          : false,
      },
    })
    return {
      terms: current.map((term) => ({
        termNumber: term.term.number,
        owedCzk: computeTermOwed(term, term.payments),
      })),
      changedTermNumber: current.find((term) => term.statusChanges?.length)?.term.number,
    }
  }
}
