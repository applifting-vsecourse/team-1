import { UnitOfWork } from "@/core/prisma/unit-of-work"
import { closingChange, isClosed } from "@/modules/economics/domain/cost-item"
import {
  checkReserve,
  OriginalReserve,
  reserveDeletionError,
  reserveSaveError,
} from "@/modules/economics/domain/reserve"
import { ReserveRepository } from "@/modules/economics/repositories/reserve.repository"
import { CostTotalsService } from "@/modules/economics/services/cost-totals.service"
import { Identity } from "@/shared/auth/domain/identity"
import { AppException } from "@/shared/errors/app.exception"
import { OrganizationAccessService } from "@/shared/organization-access/organization-access.service"
import { HttpStatus, Injectable } from "@nestjs/common"

@Injectable()
export class ReserveService {
  constructor(
    private readonly reserves: ReserveRepository,
    private readonly totals: CostTotalsService,
    private readonly access: OrganizationAccessService,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  async save(
    user: Identity,
    eventId: string,
    input: OriginalReserve & { amount?: unknown },
  ): Promise<{ id: string }> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    const checked = checkReserve(input)
    if ("error" in checked) throw new AppException(HttpStatus.BAD_REQUEST, checked.error)
    return this.unitOfWork.forEvent(eventId, async (tx) => {
      const current = await this.reserves.findByEvent(eventId, organizationId, tx)
      const error = reserveSaveError(current, { ...input, ...checked })
      if (error === "FORBIDDEN") throw this.forbidden()
      if (error === "VALIDATION_FAILED") throw new AppException(HttpStatus.BAD_REQUEST, error)
      if (error) throw new AppException(HttpStatus.CONFLICT, error)
      if (current?.amount === checked.amount) return { id: current.id }
      // The event may have been deleted while creation waited for its lock.
      if (!current && !(await this.reserves.eventExists(tx, eventId, organizationId)))
        throw this.forbidden()
      await this.totals.assertExact(tx, eventId, organizationId, { reserve: checked })
      return current
        ? this.reserves.update(tx, eventId, organizationId, current.id, checked.amount)
        : this.reserves.create(tx, eventId, organizationId, checked.amount)
    })
  }

  async delete(
    user: Identity,
    eventId: string,
    reserveId: string,
    originalAmount: number | undefined,
  ): Promise<void> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    // A draw takes the same lock, so it cannot appear between the check and deletion.
    await this.unitOfWork.forEvent(eventId, async (tx) => {
      const current = await this.reserves.findByEvent(eventId, organizationId, tx)
      // Another organizer may have replaced the reserve since the confirmation opened.
      if (!current || current.id !== reserveId) throw this.forbidden()
      const drawn = await this.reserves.drawn(tx, eventId, organizationId)
      const error = reserveDeletionError(current, drawn, originalAmount)
      if (error === "VALIDATION_FAILED") throw new AppException(HttpStatus.BAD_REQUEST, error)
      if (error) throw new AppException(HttpStatus.CONFLICT, error)
      await this.reserves.delete(tx, eventId, organizationId, reserveId)
    })
  }

  async setClosed(
    user: Identity,
    eventId: string,
    reserveId: string,
    closed: boolean,
  ): Promise<{ forecastChange: number }> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    return this.unitOfWork.forEvent(eventId, async (tx) => {
      const current = await this.reserves.findByEvent(eventId, organizationId, tx)
      if (!current || current.id !== reserveId) throw this.forbidden()
      const wasClosed = isClosed(current)
      if (wasClosed === closed) return { forecastChange: 0 }
      // Another draw may have changed the balance since the organizer loaded the list.
      const drawn = await this.reserves.drawn(tx, eventId, organizationId)
      const forecastChange = closingChange(current.amount, drawn, wasClosed, closed)
      if (forecastChange > 0) {
        await this.totals.assertExact(tx, eventId, organizationId, {
          reserve: { amount: current.amount },
        })
      }
      await this.reserves.setClosed(
        tx,
        eventId,
        organizationId,
        reserveId,
        closed ? new Date() : null,
      )
      return { forecastChange }
    })
  }

  private forbidden(): AppException {
    return new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Forbidden")
  }
}
