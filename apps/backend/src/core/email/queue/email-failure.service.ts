import { Transaction, UnitOfWork } from "@/core/prisma/unit-of-work"
import { AppException } from "@/shared/errors/app.exception"
import { HttpStatus, Injectable } from "@nestjs/common"
import {
  findBounceJob,
  finishFailedJob,
  finishReturnedJob,
  notifyDeliveryIssue,
} from "./delivery-issues.repository"
import { deliveryIssueNotification } from "./domain/delivery-issue"
import { decideBounce, PermanentBounce } from "./domain/permanent-bounce"

@Injectable()
export class EmailFailureService {
  constructor(private readonly unitOfWork: UnitOfWork) {}

  async recordBounce(bounce: PermanentBounce): Promise<void> {
    await this.unitOfWork.run(async (tx) => {
      const job = await findBounceJob(tx, bounce)
      const decision = decideBounce(job, bounce, new Date())
      if (decision.kind === "ignore") return
      if (decision.kind === "retry")
        throw new AppException(HttpStatus.SERVICE_UNAVAILABLE, "INTERNAL")
      const scope = await finishReturnedJob(tx, decision.change)
      if (scope && decision.notice) await notifyDeliveryIssue(tx, scope, decision.notice)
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
