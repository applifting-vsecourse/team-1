import { Locale } from "@/core/email/locale"
import { UnitOfWork } from "@/core/prisma/unit-of-work"
import {
  CostCategory,
  costCategoryName,
  CostCategoryOrder,
  isCostCategoryNameTaken,
  isCostCategoryRemovable,
  isFixedCostCategory,
  ListedCostCategory,
  newCostCategoryPosition,
  renamedCostCategory,
  reorderedCostCategoryPositions,
} from "@/modules/economics/domain/cost-category"
import { CostCategoriesRepository } from "@/modules/economics/repositories/cost-categories.repository"
import { Identity } from "@/shared/auth/domain/identity"
import { AppException } from "@/shared/errors/app.exception"
import { OrganizationAccessService } from "@/shared/organization-access/organization-access.service"
import { HttpStatus, Injectable } from "@nestjs/common"

/** Each event has its own categories, so a change applies to that event only (D-278). */
@Injectable()
export class CostCategoriesService {
  constructor(
    private readonly repository: CostCategoriesRepository,
    private readonly access: OrganizationAccessService,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  async listForEvent(user: Identity, eventId: string): Promise<ListedCostCategory[]> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    return this.repository.findWithUse(eventId, organizationId)
  }

  async create(user: Identity, eventId: string, input?: string): Promise<{ id: string }> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    const name = this.requiredName(input)
    // One change of an event's categories at a time, so two cannot pass the same check.
    return this.unitOfWork.forEvent(eventId, async (tx) => {
      const categories = await this.repository.findByEvent(eventId, organizationId, tx)
      // „Ostatní“ cannot be removed, so no categories means the event was deleted meanwhile.
      if (!categories.length) throw this.forbidden()
      this.assertNameFree({ name, defaultKey: null }, categories)
      const { position, last } = newCostCategoryPosition(categories)
      if (last) {
        await this.repository.update(last.id, organizationId, { position: last.position }, tx)
      }
      return this.repository.insert(eventId, organizationId, name, position, tx)
    })
  }

  async reorder(user: Identity, eventId: string, order: CostCategoryOrder): Promise<void> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    await this.unitOfWork.forEvent(eventId, async (tx) => {
      const categories = await this.repository.findByEvent(eventId, organizationId, tx)
      const eventCategoryIds = new Set(categories.map(({ id }) => id))
      if (
        !eventCategoryIds.size ||
        [...order.previous, ...order.ordered].some((id) => !eventCategoryIds.has(id))
      )
        throw this.forbidden()
      const positions = reorderedCostCategoryPositions(categories, order)
      if (positions === null)
        throw new AppException(HttpStatus.CONFLICT, "COST_CATEGORY_ORDER_CHANGED")
      for (const { id, position } of positions) {
        await this.repository.update(id, organizationId, { position }, tx)
      }
    })
  }

  async rename(
    user: Identity,
    eventId: string,
    id: string,
    input: string | undefined,
    locale: Locale,
  ): Promise<{ id: string }> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    await this.unitOfWork.forEvent(eventId, async (tx) => {
      const categories = await this.repository.findByEvent(eventId, organizationId, tx)
      const category = this.changeable(id, categories)
      const name = this.requiredName(input)
      const stored = renamedCostCategory(category, name, locale)
      // An unchanged name is no clash, even one another category got before this rule.
      if (stored !== category.name) {
        // What gets stored decides the names: a restored default one brings back both of them.
        this.assertNameFree(
          { ...category, name: stored },
          categories.filter((other) => other.id !== id),
        )
      }
      await this.repository.update(id, organizationId, { name: stored }, tx)
    })
    return { id }
  }

  async delete(user: Identity, eventId: string, id: string, locale: Locale): Promise<void> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    await this.unitOfWork.forEvent(eventId, async (tx) => {
      const categories = await this.repository.findByEvent(eventId, organizationId, tx)
      // Checked first: a category of another event must not even be locked.
      const category = costCategoryName(this.changeable(id, categories), locale)
      const use = await this.repository.lockAndFindUse(id, organizationId, tx)
      if (!isCostCategoryRemovable(use))
        throw new AppException(
          HttpStatus.CONFLICT,
          "COST_CATEGORY_IN_USE",
          "A cost item uses the category",
          { category, ...use },
        )
      await this.repository.delete(id, organizationId, tx)
    })
  }

  /** A category the organizer may rename or remove. */
  private changeable(id: string, categories: CostCategory[]): CostCategory {
    const category = categories.find((candidate) => candidate.id === id)
    // A category of another event answers like a missing one: 403, no content.
    if (!category) throw this.forbidden()
    if (isFixedCostCategory(category))
      throw new AppException(HttpStatus.CONFLICT, "COST_CATEGORY_FIXED")
    return category
  }

  private forbidden(): AppException {
    return new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Forbidden")
  }

  private requiredName(input: string | undefined): string {
    const name = input?.trim()
    if (!name) throw new AppException(HttpStatus.BAD_REQUEST, "COST_CATEGORY_NAME_REQUIRED")
    return name
  }

  private assertNameFree(
    category: Pick<CostCategory, "name" | "defaultKey">,
    others: CostCategory[],
  ): void {
    if (isCostCategoryNameTaken(category, others))
      throw new AppException(HttpStatus.CONFLICT, "COST_CATEGORY_NAME_TAKEN")
  }
}
