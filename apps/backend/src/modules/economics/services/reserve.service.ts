import { UnitOfWork } from "@/core/prisma/unit-of-work"
import { isClosed } from "@/modules/economics/domain/cost-item"
import { checkReserve, reserveDeletionError } from "@/modules/economics/domain/reserve"
import { ReserveRepository } from "@/modules/economics/repositories/reserve.repository"
import { Identity } from "@/shared/auth/domain/identity"
import { AppException } from "@/shared/errors/app.exception"
import { OrganizationAccessService } from "@/shared/organization-access/organization-access.service"
import { HttpStatus, Injectable } from "@nestjs/common"

@Injectable()
export class ReserveService {
  constructor(
    private readonly reserves: ReserveRepository,
    private readonly access: OrganizationAccessService,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  async save(
    user: Identity,
    eventId: string,
    input: { amount?: unknown },
  ): Promise<{ id: string }> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    const checked = checkReserve(input)
    if ("error" in checked) throw new AppException(HttpStatus.BAD_REQUEST, checked.error)
    return this.unitOfWork.forEvent(eventId, async (tx) => {
      const current = await this.reserves.findByEvent(eventId, organizationId, tx)
      if (current && isClosed(current))
        throw new AppException(HttpStatus.CONFLICT, "COST_RESERVE_CLOSED")
      return this.reserves.save(tx, eventId, organizationId, checked.amount)
    })
  }

  async delete(user: Identity, eventId: string, reserveId: string): Promise<void> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    // A draw takes the same lock, so it cannot appear between the check and deletion.
    await this.unitOfWork.forEvent(eventId, async (tx) => {
      const current = await this.reserves.findByEvent(eventId, organizationId, tx)
      // Another organizer may have replaced the reserve since the confirmation opened.
      if (!current || current.id !== reserveId)
        throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Forbidden")
      const error = reserveDeletionError(await this.reserves.drawn(tx, eventId, organizationId))
      if (error) throw new AppException(HttpStatus.CONFLICT, error)
      await this.reserves.delete(tx, eventId, organizationId, reserveId)
    })
  }

  async close(user: Identity, eventId: string): Promise<void> {
    await this.setClosed(user, eventId, true)
  }

  async reopen(user: Identity, eventId: string): Promise<void> {
    await this.setClosed(user, eventId, false)
  }

  private async setClosed(user: Identity, eventId: string, closed: boolean): Promise<void> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    await this.unitOfWork.forEvent(eventId, async (tx) => {
      const current = await this.reserves.findByEvent(eventId, organizationId, tx)
      if (!current) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Forbidden")
      if (isClosed(current) !== closed)
        await this.reserves.setClosed(tx, eventId, organizationId, closed ? new Date() : null)
    })
  }
}
