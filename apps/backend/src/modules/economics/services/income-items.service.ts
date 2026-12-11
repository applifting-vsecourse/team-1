import { UnitOfWork } from "@/core/prisma/unit-of-work"
import { checkIncomeItem, checkIncomeItemChange } from "@/modules/economics/domain/income-item"
import {
  IncomeItemKey,
  IncomeItemsRepository,
} from "@/modules/economics/repositories/income-items.repository"
import { Identity } from "@/shared/auth/domain/identity"
import { AppException } from "@/shared/errors/app.exception"
import { OrganizationAccessService } from "@/shared/organization-access/organization-access.service"
import { HttpStatus, Injectable } from "@nestjs/common"

type Input = Parameters<typeof checkIncomeItem>[0]

@Injectable()
export class IncomeItemsService {
  constructor(
    private readonly incomes: IncomeItemsRepository,
    private readonly access: OrganizationAccessService,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  async create(user: Identity, eventId: string, input: Input): Promise<{ id: string }> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    return this.incomes.insert(eventId, organizationId, this.checked(input))
  }

  async update(user: Identity, eventId: string, id: string, input: Input): Promise<{ id: string }> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    // The income is checked first: a foreign one answers 403 whatever the body says.
    await this.changing({ id, eventId, organizationId }, (key, tx) =>
      this.incomes.update(key, this.checked(input), tx),
    )
    return { id }
  }

  async delete(user: Identity, eventId: string, id: string): Promise<void> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    await this.changing({ id, eventId, organizationId }, (key, tx) => this.incomes.delete(key, tx))
  }

  /** Reads the income under the lock of the event, so a cancellation fee cannot slip through. */
  private changing(
    key: IncomeItemKey,
    write: (
      key: IncomeItemKey,
      tx: Parameters<IncomeItemsRepository["findOne"]>[1],
    ) => Promise<void>,
  ): Promise<void> {
    return this.unitOfWork.forEvent(key.eventId, async (tx) => {
      const income = await this.incomes.findOne(key, tx)
      if (!income) throw this.forbidden()
      const error = checkIncomeItemChange(income)
      if (error) throw new AppException(HttpStatus.CONFLICT, error)
      await write(key, tx)
    })
  }

  private checked(input: Input) {
    const checked = checkIncomeItem(input)
    if ("error" in checked) throw new AppException(HttpStatus.BAD_REQUEST, checked.error)
    return checked.income
  }

  /** A record the organizer may not touch and an unknown one answer alike: 403, no content. */
  private forbidden(): AppException {
    return new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Forbidden")
  }
}
