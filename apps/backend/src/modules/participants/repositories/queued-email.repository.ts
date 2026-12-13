import { PrismaService } from "@/core/prisma/prisma.service"
import { matchesApprovedTermChange } from "@/modules/applications/domain/change-request"
import { computeTermOwed, termHasDebt } from "@/modules/applications/domain/pricing"
import { QueuedEmail } from "@/modules/participants/domain/queued-email"
import { SubmittedApplication } from "@/modules/participants/domain/submission-confirmation"
import { Injectable } from "@nestjs/common"

/** Whether what a queued e-mail announces still holds when its turn comes (#737). */
@Injectable()
export class QueuedEmailRepository {
  constructor(private readonly prisma: PrismaService) {}

  async isOutdated(email: QueuedEmail): Promise<boolean> {
    switch (email.template) {
      case "APPLICATION_CHANGE": {
        const { basis } = email
        return basis && !("applicationId" in basis)
          ? this.isStatusChangeOutdated(basis.statusChangeId)
          : this.isTermSelectionOutdated(email.data.application, basis)
      }
      case "PAYMENT_RECEIVED":
        return this.isPaymentOutdated(email.basis.receiptId, email.basis.settledTermIds)
      case "PAYMENT_OVERDUE":
        return this.isReminderOutdated(email.basis.termIds)
      // A cancelled term stays cancelled; the others announce something that stays true.
      case "TERM_CANCELLED":
      case "SUBMISSION_CONFIRMATION":
      case "CHANGE_REQUEST_STATUS":
      case "PAYMENT_CORRECTION":
        return false
    }
  }

  /**
   * A term the reminder names was paid or left confirmed meanwhile. One message states every
   * term's amount and the total, so a stale one is dropped, not sent with a wrong sum.
   */
  private async isReminderOutdated(termIds: string[]): Promise<boolean> {
    const terms = await this.prisma.applicationTerm.findMany({
      where: { id: { in: termIds } },
      include: { payments: { where: { cancelledAt: null }, select: { amountCzk: true } } },
    })
    const isOutdated =
      terms.length < termIds.length || !terms.every((term) => termHasDebt(term, term.payments))
    if (isOutdated) {
      // The terms that still owe lose their claim with the dropped message, so the next run of the
      // automation (or a send by hand) reminds them instead of leaving the debt without a reminder.
      const owing = terms.filter((term) => termHasDebt(term, term.payments))
      if (owing.length)
        await this.prisma.applicationTerm.updateMany({
          where: { id: { in: owing.map((term) => term.id) } },
          data: { paymentReminderSentAt: null, paymentReminderSentById: null },
        })
    }
    return isOutdated
  }

  /** The application left the announced status in the term, or got there again by a newer change. */
  private async isStatusChangeOutdated(statusChangeId: string): Promise<boolean> {
    const change = await this.prisma.applicationTermStatusChange.findUnique({
      where: { id: statusChangeId },
      include: { applicationTerm: { select: { status: true } } },
    })
    if (!change || change.applicationTerm.status !== change.toStatus) return true
    const newer = await this.prisma.applicationTermStatusChange.count({
      where: {
        applicationTermId: change.applicationTermId,
        createdAt: { gt: change.createdAt },
      },
    })
    return newer > 0
  }

  private async isTermSelectionOutdated(
    application: SubmittedApplication,
    basis?: { applicationId: string; organizationId: string },
  ): Promise<boolean> {
    const scope =
      basis ??
      (await this.prisma.application.findUnique({
        where: { accessToken: application.accessToken },
        select: { id: true, organizationId: true },
      }))
    if (!scope) return true
    const terms = await this.prisma.applicationTerm.findMany({
      where: {
        applicationId: "applicationId" in scope ? scope.applicationId : scope.id,
        organizationId: scope.organizationId,
      },
      select: { status: true, term: { select: { number: true } } },
    })
    return !matchesApprovedTermChange(
      application.terms,
      terms.map(({ status, term }) => ({ status, termNumber: term.number })),
    )
  }

  /** The payment was cancelled, or a term it settled is no longer confirmed and paid. */
  private async isPaymentOutdated(receiptId: string, settledTermIds: string[]): Promise<boolean> {
    const active = await this.prisma.payment.count({ where: { receiptId, cancelledAt: null } })
    if (active === 0) return true
    const terms = await this.prisma.applicationTerm.findMany({
      where: { id: { in: settledTermIds } },
      include: { payments: { where: { cancelledAt: null }, select: { amountCzk: true } } },
    })
    // An archived term is a finished and paid one.
    return (
      terms.length < settledTermIds.length ||
      terms.some(
        (term) =>
          term.status !== "ARCHIVED" &&
          (term.status !== "CONFIRMED" || computeTermOwed(term, term.payments) > 0),
      )
    )
  }
}
