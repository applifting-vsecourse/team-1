import { UnitOfWork } from "@/core/prisma/unit-of-work"
import { checkCancellationFee, FeeCheck } from "@/modules/economics/domain/cancellation-fee"
import { parseDay } from "@/modules/economics/domain/expense"
import { CancellationFeesRepository } from "@/modules/economics/repositories/cancellation-fees.repository"
import { Identity } from "@/shared/auth/domain/identity"
import { AppException } from "@/shared/errors/app.exception"
import { OrganizationAccessService } from "@/shared/organization-access/organization-access.service"
import { HttpStatus, Injectable } from "@nestjs/common"

// Stored as the income name; the UI shows its own translated label for this kind.
const INCOME_NAME = "Storno poplatky"

@Injectable()
export class CancellationFeeService {
  constructor(
    private readonly fees: CancellationFeesRepository,
    private readonly access: OrganizationAccessService,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  /** Writes the kept amount of a cancelled term, or changes the one already written. */
  async write(
    user: Identity,
    applicationId: string,
    termId: string,
    amountCzk: number,
    date: string,
  ): Promise<void> {
    const day = parseDay(date)
    if (!day) throw new AppException(HttpStatus.BAD_REQUEST, "INCOME_ITEM_DATE_INVALID")
    await this.changing(user, applicationId, termId, async (tx, term) => {
      this.assertOk(checkCancellationFee(term, amountCzk))
      await this.fees.write(tx, term, {
        amountCzk,
        name: INCOME_NAME,
        date: day,
        userId: user.id,
      })
    })
  }

  async delete(user: Identity, applicationId: string, termId: string): Promise<void> {
    await this.changing(user, applicationId, termId, async (tx, term) => {
      if (!term.incomeId) throw new AppException(HttpStatus.NOT_FOUND, "CANCELLATION_FEE_NOT_FOUND")
      await this.fees.remove(tx, term, user.id)
    })
  }

  private async changing(
    user: Identity,
    applicationId: string,
    termId: string,
    work: (
      tx: Parameters<CancellationFeesRepository["write"]>[0],
      term: NonNullable<Awaited<ReturnType<CancellationFeesRepository["lockAndFind"]>>>,
    ) => Promise<void>,
  ): Promise<void> {
    const { organizationId } = await this.access.assertCanAccessApplication(user, applicationId)
    const eventId = await this.fees.findEventId(applicationId, termId, organizationId)
    if (!eventId) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Forbidden")
    await this.unitOfWork.forEvent(eventId, async (tx) => {
      const term = await this.fees.lockAndFind(tx, applicationId, termId, organizationId)
      if (!term) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Forbidden")
      await work(tx, term)
    })
  }

  private assertOk(check: FeeCheck): void {
    if (check.ok) return
    throw new AppException(
      check.error === "CANCELLATION_FEE_EXCEEDS_OVERPAYMENT"
        ? HttpStatus.CONFLICT
        : HttpStatus.BAD_REQUEST,
      check.error,
      undefined,
      check.maximum === undefined
        ? undefined
        : { maximum: String(check.maximum), context: "limit" },
    )
  }
}
