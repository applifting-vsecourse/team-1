import {
  checkCostItem,
  CostItemInput,
  CostOverview,
  costOverview,
} from "@/modules/economics/domain/cost-item"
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
    const [categories, items, participantCount] = await Promise.all([
      this.categories.findByOrganization(organizationId),
      this.items.findByEvent(eventId, organizationId),
      this.items.countParticipations(eventId, organizationId),
    ])
    return costOverview(categories, items, participantCount)
  }

  async create(
    user: Identity,
    eventId: string,
    input: Parameters<typeof checkCostItem>[0],
  ): Promise<{ id: string }> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    const item = await this.checked(organizationId, input)
    return this.items.create(eventId, organizationId, item)
  }

  async update(
    user: Identity,
    eventId: string,
    id: string,
    input: Parameters<typeof checkCostItem>[0],
  ): Promise<{ id: string }> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    const item = await this.checked(organizationId, input)
    if (!(await this.items.update(id, eventId, organizationId, item))) throw this.forbidden()
    return { id }
  }

  async delete(user: Identity, eventId: string, id: string): Promise<void> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    if (!(await this.items.delete(id, eventId, organizationId))) throw this.forbidden()
  }

  /** The rules a new and a changed item share. */
  private async checked(
    organizationId: string,
    input: Parameters<typeof checkCostItem>[0],
  ): Promise<CostItemInput> {
    const checked = checkCostItem(input)
    if ("error" in checked) throw new AppException(HttpStatus.BAD_REQUEST, checked.error)
    // A category of another organization answers like a missing one: 403, no content.
    const categories = await this.categories.findByOrganization(organizationId)
    if (!categories.some((category) => category.id === checked.item.categoryId))
      throw this.forbidden()
    return checked.item
  }

  /** A record the organizer may not touch and an unknown one answer alike: 403, no content. */
  private forbidden(): AppException {
    return new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Forbidden")
  }
}
