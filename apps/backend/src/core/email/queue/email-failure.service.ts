import { Transaction, UnitOfWork } from "@/core/prisma/unit-of-work"
import { AppException } from "@/shared/errors/app.exception"
import { HttpStatus, Injectable } from "@nestjs/common"
import {
  findTaggedJob,
  finishFailedJob,
  finishReturnedJob,
  notifyDeliveryIssue,
} from "./delivery-issues.repository"
import { deliveryIssueNotification, deliveryIssueWindow } from "./domain/delivery-issue"
import type { PermanentBounce } from "./domain/permanent-bounce"

@Injectable()
export class EmailFailureService {
  constructor(private readonly unitOfWork: UnitOfWork) {}

  async recordBounce({ providerMessageId, jobId, returnedAt }: PermanentBounce): Promise<void> {
    await this.unitOfWork.run(async (tx) => {
      // The tag lets us request a retry while the send is in flight. Only the provider ID can settle it.
      if (jobId) {
        const tagged = await findTaggedJob(tx, jobId)
        if (!tagged) return
        if (tagged.status === "SENDING" || tagged.status === "PENDING")
          throw new AppException(HttpStatus.SERVICE_UNAVAILABLE, "INTERNAL")
        if (tagged.providerMessageId !== providerMessageId) return
      }
      const job = await finishReturnedJob(tx, providerMessageId, returnedAt)
      if (!job || returnedAt < deliveryIssueWindow(new Date()).gte) return
      const notice = deliveryIssueNotification("RETURNED", null)
      if (notice) await notifyDeliveryIssue(tx, job, notice)
    })
  }

  async giveUp(
    id: string,
    status: "FAILED" | "UNCERTAIN",
    error: string,
    onNotSent?: (tx: Transaction) => Promise<void>,
  ): Promise<void> {
    await this.unitOfWork.run(async (tx) => {
      const job = await finishFailedJob(tx, id, status, error)
      if (!job) return
      const notice = deliveryIssueNotification(status, error)
      if (notice) await notifyDeliveryIssue(tx, job, notice)
      if (status === "FAILED") await onNotSent?.(tx)
    })
  }
}
