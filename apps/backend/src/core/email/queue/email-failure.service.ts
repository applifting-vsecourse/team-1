import { Transaction, UnitOfWork } from "@/core/prisma/unit-of-work"
import { Injectable } from "@nestjs/common"
import { finishFailedJob, notifyDeliveryIssue } from "./delivery-issues.repository"
import { deliveryIssueNotification } from "./domain/delivery-issue"

@Injectable()
export class EmailFailureService {
  constructor(private readonly unitOfWork: UnitOfWork) {}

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
