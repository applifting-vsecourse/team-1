import { checkNewCostItem, CostOverview, costOverview } from "@/modules/economics/domain/cost-item"
import { CostCategoriesRepository } from "@/modules/economics/repositories/cost-categories.repository"
import { CostItemsRepository } from "@/modules/economics/repositories/cost-items.repository"
import { Identity } from "@/shared/auth/domain/identity"
import { AppException } from "@/shared/errors/app.exception"
import { OrganizationAccessService } from "@/shared/organization-access/organization-access.service"
import { HttpStatus, Injectable } from "@nestjs/common"

@Injectable()
export class CostItemsService {
  constructor(
    private readonly items: CostItemsRepository,
    private readonly categories: CostCategoriesRepository,
    private readonly access: OrganizationAccessService,
  ) {}

  async overview(user: Identity, eventId: string): Promise<CostOverview> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    const [categories, items] = await Promise.all([
      this.categories.findByOrganization(organizationId),
      this.items.findByEvent(eventId, organizationId),
    ])
    return costOverview(categories, items)
  }

  async create(
    user: Identity,
    eventId: string,
    input: Parameters<typeof checkNewCostItem>[0],
  ): Promise<{ id: string }> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    const checked = checkNewCostItem(input)
    if ("error" in checked) throw new AppException(HttpStatus.BAD_REQUEST, checked.error)
    // A category of another organization answers like a missing one: 403, no content.
    const categories = await this.categories.findByOrganization(organizationId)
    if (!categories.some((category) => category.id === checked.item.categoryId))
      throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Forbidden")
    return this.items.create(eventId, organizationId, checked.item)
  }
}
