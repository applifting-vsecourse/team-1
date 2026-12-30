import { checkReserve } from "@/modules/economics/domain/reserve"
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
  ) {}

  /** Adds the reserve of the event or changes its amount. */
  async save(
    user: Identity,
    eventId: string,
    input: { amount?: unknown },
  ): Promise<{ id: string }> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    const checked = checkReserve(input)
    if ("error" in checked) throw new AppException(HttpStatus.BAD_REQUEST, checked.error)
    const saved = await this.reserves.save(eventId, organizationId, checked.amount)
    if (saved === "CLOSED") throw new AppException(HttpStatus.CONFLICT, "COST_RESERVE_CLOSED")
    return { id: saved.id }
  }

  /** Closed, the reserve counts only what was drawn from it, until it is reopened (D-212). */
  async close(user: Identity, eventId: string): Promise<void> {
    await this.setClosed(user, eventId, true)
  }

  async reopen(user: Identity, eventId: string): Promise<void> {
    await this.setClosed(user, eventId, false)
  }

  private async setClosed(user: Identity, eventId: string, closed: boolean): Promise<void> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    if (!(await this.reserves.setClosed(eventId, organizationId, closed)))
      throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Forbidden")
  }
}
