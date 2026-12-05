import { Locale } from "@/core/email/locale"
import { UnitOfWork } from "@/core/prisma/unit-of-work"
import {
  CostCategory,
  costCategoryName,
  isCostCategoryNameTaken,
  isCostCategoryRemovable,
  isFixedCostCategory,
  ListedCostCategory,
  newCostCategoryPosition,
  renamedCostCategory,
} from "@/modules/economics/domain/cost-category"
import { CostCategoriesRepository } from "@/modules/economics/repositories/cost-categories.repository"
import { Identity } from "@/shared/auth/domain/identity"
import { AppException } from "@/shared/errors/app.exception"
import { OrganizationAccessService } from "@/shared/organization-access/organization-access.service"
import { HttpStatus, Injectable } from "@nestjs/common"

/**
 * Categories belong to the organization, so all its events share them and a change made from one
 * event applies to all of them (D-250).
 */
@Injectable()
export class CostCategoriesService {
  constructor(
    private readonly repository: CostCategoriesRepository,
    private readonly access: OrganizationAccessService,
    private readonly unitOfWork: UnitOfWork,
  ) {}

  async listForEvent(user: Identity, eventId: string): Promise<ListedCostCategory[]> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    return this.repository.findWithUse(organizationId)
  }

  async create(user: Identity, eventId: string, input?: string): Promise<{ id: string }> {
    const { organizationId } = await this.access.assertCanAccessEvent(user, eventId)
    const name = this.requiredName(input)
    // One change of an organization's categories at a time, so two cannot pass the same check.
    return this.unitOfWork.forOrganization(organizationId, async (tx) => {
      const categories = await this.repository.findByOrganization(organizationId, tx)
      this.assertNameFree({ name, defaultKey: null }, categories)
      const { position, last } = newCostCategoryPosition(categories)
      if (last) {
        await this.repository.update(last.id, organizationId, { position: last.position }, tx)
      }
      return this.repository.insert(organizationId, name, position, tx)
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
    await this.unitOfWork.forOrganization(organizationId, async (tx) => {
      const categories = await this.repository.findByOrganization(organizationId, tx)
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
    await this.unitOfWork.forOrganization(organizationId, async (tx) => {
      const categories = await this.repository.findByOrganization(organizationId, tx)
      const use = await this.repository.lockAndFindUse(id, organizationId, tx)
      const category = costCategoryName(this.changeable(id, categories), locale)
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
    // A category of another organization answers like a missing one: 403, no content.
    if (!category) throw new AppException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Forbidden")
    if (isFixedCostCategory(category))
      throw new AppException(HttpStatus.CONFLICT, "COST_CATEGORY_FIXED")
    return category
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
