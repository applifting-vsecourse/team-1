import { PrismaService } from "@/core/prisma/prisma.service"
import { Identity } from "@/shared/auth/domain/identity"
import { OrganizationAccessService } from "@/shared/organization-access/organization-access.service"
import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from "@nestjs/common"

/**
 * Guards run before the validation pipe, so a foreign event or income answers 403 whatever
 * structure the body has. The rules of the body stay in the service.
 */
@Injectable()
export class IncomeAccessGuard implements CanActivate {
  constructor(
    private readonly access: OrganizationAccessService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<{
      params: { eventId: string; incomeId?: string }
      session?: { user?: Identity }
    }>()
    const user = request.session?.user
    if (!user) throw new ForbiddenException()
    const { eventId, incomeId } = request.params
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    if (incomeId === undefined) return true
    const income = await this.prisma.incomeItem.findFirst({
      where: { id: incomeId, eventId, organizationId },
      select: { id: true },
    })
    if (!income) throw new ForbiddenException()
    return true
  }
}
