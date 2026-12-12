import { IncomeItemsRepository } from "@/modules/economics/repositories/income-items.repository"
import { Identity } from "@/shared/auth/domain/identity"
import { AppException } from "@/shared/errors/app.exception"
import { OrganizationAccessService } from "@/shared/organization-access/organization-access.service"
import { CanActivate, ExecutionContext, HttpStatus, Injectable } from "@nestjs/common"

/**
 * Guards run before the validation pipe, so a foreign event or income answers 403 whatever
 * structure the body has. The rules of the body stay in the service.
 */
@Injectable()
export class IncomeAccessGuard implements CanActivate {
  constructor(
    private readonly access: OrganizationAccessService,
    private readonly incomes: IncomeItemsRepository,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<{
      params: { eventId: string; incomeId?: string }
      session?: { user?: Identity }
    }>()
    const user = request.session?.user
    if (!user) throw forbidden()
    const { eventId, incomeId } = request.params
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    if (incomeId === undefined) return true
    if (!(await this.incomes.exists({ id: incomeId, eventId, organizationId }))) {
      throw forbidden()
    }
    return true
  }
}

function forbidden(): AppException {
  return new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Forbidden")
}
